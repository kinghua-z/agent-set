default_model = "oneapi"

[[providers]]
name = "oneapi"
kind = "openai"
base_url = "${BASE_URL}"
models = ["${MODEL}"]
default = "${MODEL}"
api_key_env = "OPENAI_API_KEY"

[sandbox]
bash = "off"