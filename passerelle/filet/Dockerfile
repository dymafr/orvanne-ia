# Presidio livré en anglais, équipé pour le français : un modèle de langue, et trois fichiers de réglage
FROM ghcr.io/data-privacy-stack/presidio-analyzer:2.2.366@sha256:036d2f9b3c274fb36497383acef8f2d5aea528a014801c2c3040fb067990c79c
USER 0
RUN python -m pip install --no-cache-dir --no-deps \
  https://github.com/explosion/spacy-models/releases/download/fr_core_news_md-3.8.0/fr_core_news_md-3.8.0-py3-none-any.whl
COPY langue.yaml reconnaisseurs.yaml analyse.yaml /app/orvanne/
ENV NLP_CONF_FILE=/app/orvanne/langue.yaml \
    RECOGNIZER_REGISTRY_CONF_FILE=/app/orvanne/reconnaisseurs.yaml \
    ANALYZER_CONF_FILE=/app/orvanne/analyse.yaml
USER 1001
