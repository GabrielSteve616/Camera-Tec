"""
Análise de imagens capturadas usando o ChatGPT (API da OpenAI).

Credencial: variável de ambiente OPENAI_API_KEY (o SDK lê sozinho).
Modelo: gpt-5.5 por padrão; para usar outro, defina a variável OPENAI_MODEL.
"""
import os

import openai

from analise_ia import SISTEMA, _decodificar

MODELO = os.environ.get("OPENAI_MODEL", "gpt-5.5")


def analisar(data_url, contexto=""):
    """Retorna {'texto': ...} ou {'erro': ...} (mensagens em português, prontas para a tela)."""
    try:
        _decodificar(data_url)
    except ValueError as e:
        return {"erro": str(e)}

    pedido = "Analise esta captura."
    if contexto:
        pedido += "\n\nInformações do aplicativo (podem ajudar):\n" + contexto[:2000]
    conteudo = [
        {"type": "input_text", "text": pedido},
        {"type": "input_image", "image_url": data_url, "detail": "high"},
    ]
    return _chamar(SISTEMA, conteudo, 8000)


def _chamar(instrucoes, conteudo, max_tokens):
    try:
        client = openai.OpenAI()
        resposta = client.responses.create(
            model=MODELO,
            instructions=instrucoes,
            max_output_tokens=max_tokens,
            input=[{"role": "user", "content": conteudo}],
        )
    except openai.AuthenticationError:
        return {"erro": "Chave da OpenAI inválida. Confira a variável OPENAI_API_KEY."}
    except openai.PermissionDeniedError:
        return {"erro": "A chave da OpenAI não tem permissão para usar este modelo."}
    except openai.NotFoundError:
        return {"erro": f"O modelo '{MODELO}' não está disponível na sua conta. Defina OPENAI_MODEL com outro (ex.: gpt-5.4-mini)."}
    except openai.RateLimitError:
        return {"erro": "Limite de uso da OpenAI atingido (ou sem créditos). Espere um pouco ou confira o saldo da conta."}
    except openai.BadRequestError as e:
        return {"erro": f"O ChatGPT recusou o pedido: {getattr(e, 'message', e)}"}
    except openai.APIStatusError as e:
        return {"erro": f"Erro no serviço da OpenAI ({e.status_code}). Tente de novo mais tarde."}
    except openai.APIConnectionError:
        return {"erro": "Sem conexão com a internet para falar com o ChatGPT."}
    except openai.OpenAIError as e:
        # sem OPENAI_API_KEY o SDK reclama ao criar o cliente
        if "api_key" in str(e).lower():
            return {"erro": "ChatGPT não configurado: defina a variável OPENAI_API_KEY com a sua chave da OpenAI "
                            "e abra o programa de novo."}
        return {"erro": "Erro ao chamar o ChatGPT: " + str(e)[:160]}

    texto = (resposta.output_text or "").strip()
    if getattr(resposta, "status", None) == "incomplete":
        texto += "\n\n(resposta cortada por ser muito longa)"
    return {"texto": texto or "O ChatGPT não devolveu texto."}
