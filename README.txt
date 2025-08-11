Deploy via Git to Netlify (Functions required). Drag&drop won't run Functions.

ENV VARS (Netlify > Site settings > Build & deploy > Environment):
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
GOOGLE_REDIRECT_URI = https://<yoursite>.netlify.app/.netlify/functions/google-oauth-callback
ALLOWED_EMAILS = your@email
OPENAI_API_KEY
ASSEMBLYAI_API_KEY
PAYPAL_CLIENT_ID
PAYPAL_PLAN_BASIC
PAYPAL_PLAN_STANDARD
PAYPAL_PLAN_PREMIUM
