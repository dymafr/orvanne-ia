# Passe un modèle de seize à huit bits (FP8). À lancer dans un environnement à part de vLLM (requirements.txt).
from llmcompressor import oneshot
from llmcompressor.modifiers.quantization import QuantizationModifier
from llmcompressor.utils import load_context
from transformers import AutoModelForCausalLM, AutoTokenizer

MODELE = "ibm-granite/granite-4.2-3b"
COMMIT = "4e9c275e232f10211ec88644d106a1f6a1b60e06"
SORTIE = "granite-4.2-3b-FP8"

with load_context():
    modele = AutoModelForCausalLM.from_pretrained(MODELE, revision=COMMIT)
    decoupage = AutoTokenizer.from_pretrained(MODELE, revision=COMMIT)

# Les poids passent en huit bits ; les activations suivront, au moment du calcul.
# La dernière couche reste en seize bits : c’est elle qui choisit les mots.
recette = QuantizationModifier(targets="Linear", scheme="FP8_DYNAMIC", ignore=["lm_head"])
oneshot(model=modele, recipe=recette)

modele.save_pretrained(SORTIE)
decoupage.save_pretrained(SORTIE)
print(f"Enregistré dans {SORTIE}")
