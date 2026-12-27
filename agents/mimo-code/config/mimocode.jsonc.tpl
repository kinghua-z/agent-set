{
  "model": "oneapi/${MODEL}",
  "provider": {
    "oneapi": {
      "npm": "@ai-sdk/openai-compatible",
      "options": {
        "baseURL": "${BASE_URL}",
        "apiKey": "${API_KEY}"
      },
      "models": {
        "${MODEL}": {}
      }
    }
  }
}