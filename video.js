/* NoMaris Video page: AI detection summaries via MQTT and annotated feed from local vision server. */
const DEVICE_ID = "7f3c91a8d2b64e0f";
const BASE = `phonegps/esp8266/${DEVICE_ID}`;
const $ = (id) => document.getElementById(id);
const statusTopic = `${BASE}/vision/status`;
const detectionsTopic = `${BASE}/vision/detections`;

function setStatus(status) {
  const online = Boolean(status && status.online);
  const label = $("visionStatus"), dot = $("visionDot");
  if (label) label.textContent = online ? "Vision system online" : "Vision system offline";
  if (dot) dot.className = online ? "dot online" : "dot offline";
  if (status && status.message && !online && label) label.title = status.message;
}
function showDetections(data) {
  if (!data || typeof data !== "object") return;
  setStatus({ online: true });
  const counts = data.counts || {};
  if ($("visionTotal")) $("visionTotal").textContent = String(Number(data.total ?? 0));
  if ($("countBottle")) $("countBottle").textContent = String(Number(counts.bottle ?? 0));
  if ($("countNylon")) $("countNylon").textContent = String(Number(counts["nylon waste"] ?? 0));
  if ($("countLeaf")) $("countLeaf").textContent = String(Number(counts.leaf ?? 0));
  const detections = Array.isArray(data.detections) ? data.detections : [];
  if ($("visionLatest")) {
    if (detections.length) {
      const d = detections[0];
      const confidence = Number(d.confidence);
      $("visionLatest").textContent = `${d.class || "Object"} (${Number.isFinite(confidence) ? (confidence * 100).toFixed(1) + "%" : "confidence unavailable"})`;
    } else $("visionLatest").textContent = "No objects detected in latest frame";
  }
  if ($("visionUpdated")) $("visionUpdated").textContent = data.timestamp ? new Date(data.timestamp).toLocaleTimeString() : new Date().toLocaleTimeString();
}

document.addEventListener("DOMContentLoaded", () => {
  const img = $("visionFeed"), hint = $("visionFeedHint");
  if (img && hint) {
    img.addEventListener("load", () => { hint.style.display = "none"; });
    img.addEventListener("error", () => { hint.style.display = "block"; hint.textContent = "Camera feed is not available here. Open the Video page from the laptop's local NoMaris dashboard."; });
  }
  const client = mqtt.connect("wss://broker.hivemq.com:8884/mqtt", {
    clientId: "nomaris-video-" + Math.random().toString(16).slice(2, 10), clean: true,
    reconnectPeriod: 3000
  });
  client.on("connect", () => {
    if ($("mqttStatus")) $("mqttStatus").textContent = "Connected";
    client.subscribe([statusTopic, detectionsTopic]);
  });
  client.on("reconnect", () => { if ($("mqttStatus")) $("mqttStatus").textContent = "Reconnecting…"; });
  client.on("offline", () => { if ($("mqttStatus")) $("mqttStatus").textContent = "Offline"; });
  client.on("error", () => { if ($("mqttStatus")) $("mqttStatus").textContent = "Connection error"; });
  client.on("message", (topic, payload) => {
    try {
      const data = JSON.parse(payload.toString());
      if (topic === statusTopic) setStatus(data);
      if (topic === detectionsTopic) showDetections(data);
    } catch (error) { console.warn("Invalid vision message", error); }
  });
});
