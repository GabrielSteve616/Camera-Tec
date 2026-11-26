"""
Análise de imagens capturadas pela câmera usando o Claude (API da Anthropic).

Credenciais: o SDK procura sozinho, nesta ordem, a variável ANTHROPIC_API_KEY,
ANTHROPIC_AUTH_TOKEN ou um login feito com `ant auth login`. Nada de chave no código.
"""
import base64
import re

import anthropic

MODELO = "claude-opus-5-5"

SISTEMA = """Você analisa imagens capturadas pela webcam de um usuário brasileiro, para um painel de realidade aumentada.
Responda em português do Brasil, de forma curta e organizada, em tópicos com títulos em negrito (markdown simples).

Diga, conforme o que a imagem mostrar:
- **O que é**: o objeto principal (ignore pessoas e mãos que estiverem segurando o objeto; nunca tente identificar ou descrever pessoas).
- **Conteúdo**: se for um recipiente (garrafa, copo, pote, caixa), o que parece haver dentro, cor, quanto está cheio (em %) e se é possível ver rótulo, marca ou volume.
- **Medidas**: altura, largura e profundidade estimadas em centímetros. Use a dica de medida enviada junto, se houver, e diga o quanto a estimativa é confiável.
- **Texto e dados**: se houver texto impresso (folha, rótulo, nota, tabela), transcreva as informações principais. Se houver números ou tabela, analise: totais, médias, maior e menor valor, tendências ou algo que chame atenção.
- **Observações**: estado de conservação, material aparente e qualquer detalhe útil.

Pule os tópicos que não se aplicam. Quando não der para saber algo pela imagem, diga que não dá para saber em vez de inventar."""


def _decodificar(data_url):
    m = re.match(r"^data:(image/(?:jpeg|png|webp|gif));base64,(.+)$", data_url or "", re.S)
    if not m:
        raise ValueError("imagem inválida (esperado data URL jpeg/png/webp/gif)")
    base64.b64decode(m.group(2), validate=True)  # confere se o base64 é válido
    return m.group(1), m.group(2)


def analisar(data_url, contexto=""):
    """Retorna {'texto': ...} ou {'erro': ...} (mensagens em português, prontas para a tela)."""
    try:
        tipo, dados = _decodificar(data_url)
    except ValueError as e:
        return {"erro": str(e)}

    pedido = "Analise esta captura."
    if contexto:
        pedido += "\n\nInformações do aplicativo (podem ajudar):\n" + contexto[:2000]
    conteudo = [
        {"type": "image", "source": {"type": "base64", "media_type": tipo, "data": dados}},
        {"type": "text", "text": pedido},
    ]
    return _chamar(SISTEMA, conteudo, effort="medium", max_tokens=16000)


def _chamar(sistema, conteudo, effort, max_tokens):
    try:
        client = anthropic.Anthropic()
        resposta = client.beta.messages.create(
            model=MODELO,
            max_tokens=max_tokens,
            # recusa de segurança: o próprio servidor tenta de novo num modelo de reserva
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            output_config={"effort": effort},
            system=sistema,
            messages=[{"role": "user", "content": conteudo}],
        )
    except anthropic.AuthenticationError:
        return {"erro": "Chave da API da Anthropic inválida. Confira a variável ANTHROPIC_API_KEY."}
    except anthropic.PermissionDeniedError:
        return {"erro": "A chave da API não tem permissão para usar este modelo."}
    except anthropic.RateLimitError:
        return {"erro": "Muitas análises seguidas. Espere um pouco e tente de novo."}
    except anthropic.BadRequestError as e:
        return {"erro": f"A IA recusou o pedido: {e.message}"}
    except anthropic.APIStatusError as e:
        return {"erro": f"Erro no serviço da IA ({e.status_code}). Tente de novo mais tarde."}
    except anthropic.APIConnectionError:
        return {"erro": "Sem conexão com a internet para falar com a IA."}
    except (anthropic.AnthropicError, TypeError) as e:
        # sem nenhuma credencial configurada o SDK reclama ao enviar ("Could not resolve authentication method")
        if "authentication" in str(e).lower() or "api_key" in str(e).lower():
            return {"erro": "IA não configurada: defina a variável ANTHROPIC_API_KEY com a sua chave da Anthropic "
                            "e abra o programa de novo."}
        return {"erro": "Erro ao chamar a IA: " + str(e)[:160]}

    if resposta.stop_reason == "refusal":
        return {"erro": "A IA preferiu não analisar esta imagem."}
    texto = "\n".join(b.text for b in resposta.content if b.type == "text").strip()
    if resposta.stop_reason == "max_tokens":
        texto += "\n\n(resposta cortada por ser muito longa)"
    return {"texto": texto or "A IA não devolveu texto."}
