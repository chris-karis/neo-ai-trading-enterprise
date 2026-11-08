from .kronos import KronosTokenizer, Kronos, KronosPredictor

# Primary Neo Foundation Model Exports
NeoTokenizer = KronosTokenizer
Neo = Kronos
NeoPredictor = KronosPredictor

model_dict = {
    'neo_tokenizer': NeoTokenizer,
    'neo': Neo,
    'neo_predictor': NeoPredictor,
    'kronos_tokenizer': KronosTokenizer,
    'kronos': Kronos,
    'kronos_predictor': KronosPredictor
}


def get_model_class(model_name):
    if model_name in model_dict:
        return model_dict[model_name]
    else:
        print(f"Model {model_name} not found in model_dict")
        raise NotImplementedError


