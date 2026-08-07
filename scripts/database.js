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

  return Promise.all((data || []).map(async (row) => ({
    id: row.id,
    userId: row.user_id,
    imagePath: row.image,
    imageUrl: await resolveImageUrl(row.image),
    caption: row.caption || "",
    place: row.place_name || "",
    lat: typeof row.latitude === "number" ? row.latitude : null,
    lng: typeof row.longitude === "number" ? row.longitude : null,
    timestamp: new Date(row.captured_at).getTime(),
    createdAt: new Date(row.created_at).getTime(),
  })));
}

async function addSupabaseMemory(memory) {
  const client = getSupabaseClient();
  const user = getCurrentSupabaseUser();
  const imagePath = `${user.id}/${Date.now()}-${crypto.randomUUID()}.jpg`;

  const upload = await client.storage
    .from(SUPABASE_IMAGE_BUCKET)
    .upload(imagePath, memory.photo, {
      cacheControl: "3600",
      contentType: memory.photo.type || "image/jpeg",
      upsert: false,
    });

  if (upload.error) throw upload.error;

  const insert = await client.from("image_table").insert({
    user_id: user.id,
    image: imagePath,
    caption: memory.caption,
    place_name: memory.place,
    latitude: memory.lat,
    longitude: memory.lng,
    captured_at: new Date(memory.timestamp).toISOString(),
  });

  if (insert.error) {
    await client.storage.from(SUPABASE_IMAGE_BUCKET).remove([imagePath]);
    throw insert.error;
  }
}

async function removeSupabaseMemory(id) {
  const client = getSupabaseClient();
  const memory = state.memories.find((item) => item.id === id);
  const { error } = await client.from("image_table").delete().eq("id", id);
  if (error) throw error;
  if (memory?.imagePath) await client.storage.from(SUPABASE_IMAGE_BUCKET).remove([memory.imagePath]);
}

async function resolveImageUrl(pathOrUrl) {
  if (!pathOrUrl || /^https?:|^data:|^blob:/i.test(pathOrUrl)) return pathOrUrl;
  const client = getSupabaseClient();
  const { data, error } = await client.storage
    .from(SUPABASE_IMAGE_BUCKET)
    .createSignedUrl(pathOrUrl, 60 * 60);

  if (error) {
    console.error(error);
    return "";
  }
  return data.signedUrl;
}
