provider add oneapi --name "OneAPI" --type openai-compat --base-url "${BASE_URL}" --api-key "${API_KEY}"
model add oneapi/${MODEL} --name "${MODEL}" --context-window 128000
model large oneapi/${MODEL}
model small oneapi/${MODEL}