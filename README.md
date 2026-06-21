# Helpdesk Automatizado (AWS Step Functions + Amazon Bedrock)

Este repositório contém a definição da máquina de estados AWS Step Functions para um helpdesk automatizado que usa Lambdas e Amazon Bedrock (Claude) para classificação, diagnóstico e geração de relatórios de chamados de suporte técnico.

Base: helpdesk-stepfunction-asl.json

## Visão geral

A Step Function recebe um chamado (problema com máquina), utiliza modelos de linguagem (Anthropic Claude via Bedrock) para:
- classificar a categoria e prioridade do chamado;
- gerar instruções de atendimento (hardware, software, rede ou geral);
- verificar se a resolução pode ser feita remotamente;
- escalar para técnico presencial quando necessário;
- gerar e salvar um relatório final no S3 e notificar por e-mail (SES).

A orquestração principal está na file `helpdesk-stepfunction-asl.json`.

## Estados principais (resumo)

- ReceberChamado (Task - Lambda): valida e cria o ticket.
- ClassificarProblema (Task - Bedrock): Claude retorna um JSON com categoria, prioridade, resumo e tags.
- ParsearClassificacao (Task - Lambda): parse do JSON retornado pelo Claude e injeção no estado.
- RotearAtendimento (Choice): roteia para uma das rotas de atendimento com base na categoria.
- AtendimentoHardware / AtendimentoSoftware / AtendimentoRede / AtendimentoGeral (Task - Bedrock): gera solução passo a passo.
- VerificarResolucao (Task - Lambda): define se pode ser resolvido remotamente.
- EscalarTecnico (Task - Lambda): cria Ordem de Serviço e notifica técnico presencial.
- EncerrarChamado (Task - Lambda): registra encerramento no banco.
- GerarRelatorio (Task - Bedrock): gera relatório final em português.
- SalvarRelatorio (Task - Lambda): salva relatório no S3 e envia notificação por SES.
- TratarErro (Task - Lambda): fluxo de erro centralizado.

## Contracts (JSON Schema) e Validators

Adicionei contratos JSON (schemas + exemplos) para cada Lambda em `contracts/` e scripts de validação em `validators/`.

Arquivos adicionados:

- contracts/helpdesk-ReceberChamado.json
- contracts/helpdesk-ParsearClassificacao.json
- contracts/helpdesk-VerificarResolucao.json
- contracts/helpdesk-EscalarTecnico.json
- contracts/helpdesk-EncerrarChamado.json
- contracts/helpdesk-SalvarRelatorio.json
- contracts/helpdesk-TratarErro.json

Validators:

- validators/validate_contracts.js (Node.js/ajv) — valida example_input e example_output embutidos no contrato
- validators/validate_contracts.py (Python/jsonschema) — mesma funcionalidade em Python

Como usar (Node.js):

1. Instale dependências:

   npm install ajv ajv-formats

2. Execute a validação para um contrato:

   node validators/validate_contracts.js contracts/helpdesk-ReceberChamado.json

Como usar (Python):

1. Crie um virtualenv e instale jsonschema:

   python3 -m venv .venv
   source .venv/bin/activate
   pip install jsonschema

2. Execute a validação:

   python3 validators/validate_contracts.py contracts/helpdesk-ReceberChamado.json

Observações:

- Os contratos incluem `input_schema`, `output_schema`, `example_input` e `example_output`. Use `input_schema`/`output_schema` para validar payloads em testes e CI.
- Ajuste os schemas conforme os requisitos do seu backend (ex.: campos adicionais, formatos, constraints).

## Funções Lambda esperadas

O Step Function referencia as seguintes Lambdas (substitua ACCOUNT_ID e região conforme necessário):

- helpdesk-ReceberChamado
- helpdesk-ParsearClassificacao
- helpdesk-VerificarResolucao
- helpdesk-EscalarTecnico
- helpdesk-EncerrarChamado
- helpdesk-SalvarRelatorio
- helpdesk-TratarErro

Cada lambda deve aceitar e retornar payloads JSON conforme os caminhos usados no ASL (consulte `helpdesk-stepfunction-asl.json` e os contratos em `contracts/`).

## Modelos Bedrock (Anthropic)

A máquina usa `anthropic.claude-sonnet-4-6` (exemplo). Parâmetros principais:
- anthropic_version: bedrock-2023-05-31
- max_tokens: valores variados por estado (ex.: 512 para classificação; 1024 para atendimentos/relatório)

Os prompts (system/messages) estão embutidos no ASL; ajuste conforme necessidade e política de uso.

## Exemplo de input para execução

{
  "problema": "O computador não liga e não há indicação de energia",
  "usuario": "Maria Silva",
  "setor": "Financeiro"
}

A Step Function usa esses campos para processar o fluxo e manter o estado.

## Substituições necessárias

- ACCOUNT_ID: substituir pelo ID da conta AWS em ARNs de Lambda e no nome do bucket S3 (ex.: helpdesk-relatorios-ACCOUNT_ID).
- Região: ajuste se não for us-east-1.
- Verifique o nome do modelo Bedrock e permissões para chamar o serviço Bedrock.

## Permissões / IAM

A role de execução da Step Functions precisa permissões para:
- invocar as Lambdas referenciadas (lambda:InvokeFunction)
- chamar Bedrock (bedrock:InvokeModel ou ações equivalentes)
- ler/gravar em S3 (s3:GetObject, s3:PutObject) para salvar relatórios
- enviar e-mails via SES (ses:SendEmail / SendRawEmail) se implementado pela lambda
- logs (CloudWatch Logs)

As Lambdas precisam também das permissões que executam (S3, SES, DynamoDB/RDS, SNS, etc.).

## Implantação (sugestão)

1. Criar as Lambdas mencionadas e garantir nomes/ARNs corretos.
2. Criar o bucket S3 `helpdesk-relatorios-<ACCOUNT_ID>`.
3. Ajustar `helpdesk-stepfunction-asl.json`: substituir ACCOUNT_ID, região e verificar ARNs.
4. Criar a State Machine na AWS Step Functions (Console, AWS CLI ou IaC).
5. Garantir que a role da State Machine tenha as permissões listadas.
6. Testar com payloads de exemplo.

## Custos e limites

- Bedrock e modelos Anthropic são cobrados por token / uso — monitore custo e configure limites.
- Step Functions e Lambdas têm custo por execução/tempo; otimize mensagens e número de tentativas.

## Testes e troubleshooting

- Verifique logs do CloudWatch para cada Lambda.
- Veja as execuções da Step Functions no console para identificar o estado e payloads por etapa.
- Em caso de erro 409 ao criar/atualizar arquivos via API, sincronize o estado local com o repositório.

## Observações

- O prompts e o conteúdo retornado pelo modelo são tratados em português; adapte para outro idioma se necessário.
- Garanta controle de acesso a dados sensíveis que possam ser enviados ao modelo Bedrock.

## Licença

Use a licença que preferir — por padrão, inclua um arquivo LICENSE se desejar abrir o projeto.
