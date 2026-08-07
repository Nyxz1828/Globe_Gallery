"use strict";

const SUPABASE_IMAGE_BUCKET = "memory-images";

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id", autoIncrement: true });
        store.createIndex("timestamp", "timestamp");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function dbRequest(mode, callback) {
  return new Promise((resolve, reject) => {
    const transaction = state.db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    const request = callback(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAllMemories() {
  if (shouldUseSupabase()) return getSupabaseMemories();
  return dbRequest("readonly", (store) => store.getAll());
}

async function addMemory(memory) {
  if (isSupabaseConfigured?.() && !getCurrentSupabaseUser?.()) {
    throw new Error("Please sign in before saving photos to Supabase.");
  }
  if (shouldUseSupabase()) return addSupabaseMemory(memory);
  return dbRequest("readwrite", (store) => store.add(memory));
}

async function removeMemory(id) {
  if (shouldUseSupabase()) return removeSupabaseMemory(id);
  return dbRequest("readwrite", (store) => store.delete(id));
}

const clearMemories = () => dbRequest("readwrite", (store) => store.clear());

function shouldUseSupabase() {
  return Boolean(isSupabaseConfigured?.() && getCurrentSupabaseUser?.());
}

async function getSupabaseMemories() {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("image_table")
    .select("id,user_id,image,caption,place_name,latitude,longitude,captured_at,created_at")
    .order("captured_at", { ascending: false });

  if (error) throw error;

  return Promise.all((data || []).map(async (row) => {
    const image = await resolveImageUrl(row.image);
    return {
      id: row.id,
      userId: row.user_id,
      imagePath: row.image,
      imageUrl: image.url,
      imageError: image.error,
      caption: row.caption || "",
      place: row.place_name || "",
      lat: typeof row.latitude === "number" ? row.latitude : null,
      lng: typeof row.longitude === "number" ? row.longitude : null,
      timestamp: new Date(row.captured_at).getTime(),
      createdAt: new Date(row.created_at).getTime(),
    };
  }));
}

async function addSupabaseMemory(memory) {
  const client = getSupabaseClient();
  const user = await getAuthenticatedSupabaseUser();
  const imagePath = `${user.id}/${Date.now()}-${crypto.randomUUID()}.${getImageExtension(memory.photo)}`;
  if (!imagePath.startsWith(`${user.id}/`)) throw new Error("Invalid image upload path.");

  const upload = await client.storage
    .from(SUPABASE_IMAGE_BUCKET)
    .upload(imagePath, memory.photo, {
      cacheControl: "3600",
      contentType: memory.photo.type || "image/jpeg",
      upsert: false,
    });

  if (upload.error) throw new Error(`Storage upload failed: ${upload.error.message}`);

  const storedImagePath = upload.data?.path || imagePath;
  const insert = await client.from("image_table").insert({
    user_id: user.id,
    image: storedImagePath,
    caption: memory.caption,
    place_name: memory.place,
    latitude: memory.lat,
    longitude: memory.lng,
    captured_at: new Date(memory.timestamp).toISOString(),
  });

  if (insert.error) {
    await client.storage.from(SUPABASE_IMAGE_BUCKET).remove([storedImagePath]);
    throw new Error(`Database save failed: ${insert.error.message}`);
  }

  const image = await resolveImageUrl(storedImagePath);
  if (!image.url) console.warn("Uploaded image could not be verified yet:", image.error);
}

function getImageExtension(file) {
  const type = file?.type || "image/jpeg";
  const extensionByType = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/heic": "heic",
    "image/heif": "heif",
  };
  return extensionByType[type] || "jpg";
}

async function removeSupabaseMemory(id) {
  const client = getSupabaseClient();
  const memory = state.memories.find((item) => item.id === id);
  const { error } = await client.from("image_table").delete().eq("id", id);
  if (error) throw new Error(`Database delete failed: ${error.message}`);
  if (memory?.imagePath) await client.storage.from(SUPABASE_IMAGE_BUCKET).remove([memory.imagePath]);
}

async function getAuthenticatedSupabaseUser() {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    throw new Error("Please sign in again before saving photos.");
  }
  loginHeaderState.user = data.user;
  return data.user;
}

async function resolveImageUrl(pathOrUrl) {
  if (!pathOrUrl) return { url: "", error: "No image path saved" };
  if (/^https?:|^data:|^blob:/i.test(pathOrUrl)) return { url: pathOrUrl, error: "" };
  const client = getSupabaseClient();
  const cleanPath = normalizeStoragePath(pathOrUrl);
  const signed = await createImageSignedUrl(cleanPath);
  if (signed.url) return signed;

  const fallbackPath = await findStoredImagePath(cleanPath);
  if (!fallbackPath || fallbackPath === cleanPath) return signed;
  const fallbackSigned = await createImageSignedUrl(fallbackPath);
  if (fallbackSigned.url) return fallbackSigned;

  const publicUrl = client.storage.from(SUPABASE_IMAGE_BUCKET).getPublicUrl(fallbackPath).data?.publicUrl || "";
  return publicUrl ? { url: publicUrl, error: "" } : fallbackSigned;
}

async function createImageSignedUrl(path) {
  const client = getSupabaseClient();
  const { data, error } = await client.storage
    .from(SUPABASE_IMAGE_BUCKET)
    .createSignedUrl(path, 60 * 60 * 24);

  if (error) {
    console.error(error);
    return { url: "", error: error.message || "Storage URL could not be created" };
  }
  return { url: data.signedUrl, error: "" };
}

function normalizeStoragePath(path) {
  return String(path)
    .replace(/^\/+/, "")
    .replace(/^memory-images\/+/, "");
}

async function findStoredImagePath(path) {
  const client = getSupabaseClient();
  const user = getCurrentSupabaseUser?.();
  const fileName = path.split("/").pop();
  if (!user?.id || !fileName) return "";

  const { data, error } = await client.storage.from(SUPABASE_IMAGE_BUCKET).list(user.id, {
    limit: 100,
    search: fileName,
  });
  if (error) {
    console.error(error);
    return "";
  }

  const match = data?.find((item) => item.name === fileName);
  return match ? `${user.id}/${match.name}` : "";
}

async function findMissingSupabaseImages() {
  const client = getSupabaseClient();
  const memories = await getSupabaseMemories();
  const missing = memories.filter((memory) => !memory.imageUrl);
  console.table(missing.map((memory) => ({
    id: memory.id,
    imagePath: memory.imagePath,
    error: memory.imageError,
  })));
  return missing;
}

async function refreshMemoryImageUrl(memory) {
  if (!memory?.imagePath) return "";
  const image = await resolveImageUrl(memory.imagePath);
  memory.imageUrl = image.url;
  memory.imageError = image.error;
  return memory.imageUrl;
}
