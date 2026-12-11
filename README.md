# Seu Estilo Barbearia

Requisito: **Node.js 22.13 ou mais novo** (https://nodejs.org, versão LTS). Não há outras dependências.

## Rodar (terminal do VS Code, dentro desta pasta)

    npm install
    copy .env.example .env      (Mac/Linux: cp .env.example .env)

Abra o `.env`, preencha `ADMIN_SENHA` (mínimo 8 caracteres) e salve.

    npm start

Acesse http://localhost:3000. Testes: `npm test`.

## Primeiro uso
Em **Configurações**: informe o WhatsApp, a chave Pix, o link de cartão e o preço do plano Corte + Barba. Confira o preço do plano Corte (R$ 160, herdado do antigo Gold) e as durações dos cortes infantis (30 min).

## Dados e backup
Ficam em `dados/` (banco SQLite e mídias). Pare o servidor e copie a pasta para fazer backup.

## Publicar na internet
GitHub Pages **não serve**, pois o sistema precisa de servidor. Use uma hospedagem Node.js com **disco persistente** (ex.: VPS, Render ou Railway com volume) e HTTPS. Variáveis: `ADMIN_EMAIL`, `ADMIN_SENHA`, `HOST=0.0.0.0`, `HTTPS=1` e `DADOS` apontando para o disco persistente. Nunca envie `.env` ou `dados/` ao GitHub.

## Limitações
- Um profissional (uma cadeira) na agenda.
- Pix e cartão não confirmam sozinhos: confira o extrato e confirme na agenda.
- Mensagens de WhatsApp são abertas pelo botão; não há envio automático.
- O cliente se identifica por nome e telefone (sem código por SMS).
- Atrás de um proxy, o limite de tentativas é compartilhado entre visitantes.

Se o PowerShell bloquear o `npm`, use `npm.cmd` no lugar (não é preciso mudar nada no Windows).
