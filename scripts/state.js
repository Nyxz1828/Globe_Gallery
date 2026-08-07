"use strict";

const DB_NAME = "atlas-booth-db";
const STORE_NAME = "memories";
const DB_VERSION = 1;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const state = {
  db: null,
  stream: null,
  facingMode: "user",
  capturedBlob: null,
  memories: [],
  filteredMemories: [],
  currentModalId: null,
  globe: null,
  objectUrls: new Map(),
};

const els = {
  video: $("#cameraVideo"),
  canvas: $("#captureCanvas"),
  preview: $("#capturePreview"),
  cameraEmpty: $("#cameraEmpty"),
  cameraControls: $("#cameraControls"),
  cameraBadge: $("#cameraBadge"),
  startCameraBtn: $("#startCameraBtn"),
  switchCameraBtn: $("#switchCameraBtn"),
  stopCameraBtn: $("#stopCameraBtn"),
  captureBtn: $("#captureBtn"),
  fileInput: $("#fileInput"),
  countdown: $("#countdown"),
  flash: $("#flash"),
  memoryForm: $("#memoryForm"),
  captionInput: $("#captionInput"),
  placeInput: $("#placeInput"),
  dateInput: $("#dateInput"),
  latInput: $("#latInput"),
  lngInput: $("#lngInput"),
  locationStatus: $("#locationStatus"),
  locateBtn: $("#locateBtn"),
  retakeBtn: $("#retakeBtn"),
  saveBtn: $("#saveBtn"),
  searchInput: $("#searchInput"),
  sortSelect: $("#sortSelect"),
  gallery: $("#gallery"),
  emptyState: $("#emptyState"),
  loadDemoBtn: $("#loadDemoBtn"),
  photoCount: $("#photoCount"),
  placeCount: $("#placeCount"),
  dayCount: $("#dayCount"),
  modal: $("#memoryModal"),
  modalCloseBtn: $("#modalCloseBtn"),
  modalImage: $("#modalImage"),
  modalDate: $("#modalDate"),
  modalCaption: $("#modalCaption"),
  modalPlace: $("#modalPlace"),
  modalCoordinates: $("#modalCoordinates"),
  downloadPhotoBtn: $("#downloadPhotoBtn"),
  deleteMemoryBtn: $("#deleteMemoryBtn"),
  toast: $("#toast"),
  exportBtn: $("#exportBtn"),
  importBackupInput: $("#importBackupInput"),
  clearAllBtn: $("#clearAllBtn"),
  globeFallback: $("#globeFallback"),
  navToggle: $("#navToggle"),
  mainNav: $("#mainNav"),
};
