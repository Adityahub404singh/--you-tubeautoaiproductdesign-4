import { classifyProviderError } from "./video-pipeline.mjs";

export async function requestFluxSchnellImage({ prompt, width, height, token, fetchImpl = fetch, pollIntervalMs = 5000, timeoutMs = 90000 }) {
  if (!token) return { success: false, errorCategory: "not_configured", retryable: false, message: "Replicate API credentials are not configured." };
  let prediction;
  try {
    prediction = await fetchImpl("https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait" },
      body: JSON.stringify({ input: {
        prompt: String(prompt).slice(0, 1800), aspect_ratio: width < height ? "9:16" : "16:9",
        output_format: "jpg", output_quality: 90, num_inference_steps: 4, go_fast: true,
      } }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return { success: false, errorCategory: "network", retryable: false, message: "Replicate image request failed before a response; it was not automatically retried because request creation is ambiguous." };
  }

  let predictionData = await prediction.json().catch(() => ({}));
  if (!prediction.ok) {
    const failure = classifyProviderError(predictionData, prediction.status);
    return { success: false, errorCategory: failure.category, retryable: failure.category === "transient", message: failure.userMessage };
  }
  const predictionId = typeof predictionData.id === "string" ? predictionData.id : null;
  const deadline = Date.now() + timeoutMs;
  while (["starting", "processing"].includes(predictionData.status) && predictionData.urls?.get && Date.now() < deadline) {
    if (pollIntervalMs > 0) await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
    let poll;
    try {
      poll = await fetchImpl(predictionData.urls.get, {
        headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000),
      });
    } catch {
      return { success: false, errorCategory: "network", retryable: false, predictionId, message: "Replicate prediction status could not be checked; the request was not submitted again." };
    }
    if (!poll.ok) {
      const failure = classifyProviderError({}, poll.status);
      return { success: false, errorCategory: failure.category, retryable: false, predictionId, message: failure.userMessage };
    }
    predictionData = await poll.json().catch(() => ({}));
  }
  if (predictionData.status !== "succeeded") {
    return { success: false, errorCategory: predictionData.status === "failed" ? "provider_failure" : "timeout", retryable: false, predictionId, message: "Replicate did not finish the image prediction within the configured timeout." };
  }
  const imageUrl = Array.isArray(predictionData.output) ? predictionData.output[0] : predictionData.output;
  if (typeof imageUrl !== "string" || !imageUrl.startsWith("https://")) {
    return { success: false, errorCategory: "invalid_output", retryable: false, predictionId, message: "Replicate returned no valid image URL." };
  }
  let image;
  try {
    image = await fetchImpl(imageUrl, { signal: AbortSignal.timeout(30000) });
  } catch {
    return { success: false, errorCategory: "network", retryable: false, predictionId, message: "Generated image could not be downloaded; no new prediction was submitted." };
  }
  if (!image.ok || !(image.headers.get("content-type") || "").startsWith("image/")) {
    return { success: false, errorCategory: "invalid_output", retryable: false, predictionId, message: "Replicate output was not a valid image response." };
  }
  const buffer = Buffer.from(await image.arrayBuffer());
  if (buffer.length < 5000) return { success: false, errorCategory: "invalid_output", retryable: false, predictionId, message: "Replicate image output was unexpectedly small." };
  return { success: true, buffer, predictionId, model: "black-forest-labs/flux-schnell", license: "Apache-2.0" };
}
