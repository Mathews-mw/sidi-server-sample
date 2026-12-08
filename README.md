# Custom Server

Servidor de testes para distribuir arquivos e verificar como clientes se conectam por HTTP/1.1 e HTTP/2. A aplicação usa Node.js, TypeScript e Fastify, com validação via Zod e documentação da API no Swagger.

Os arquivos são colocados manualmente em `downloads/`. O cliente solicita um arquivo pelo nome e o servidor transmite o conteúdo por streaming. O diretório funciona como a fonte dos arquivos, sem banco de dados ou endpoint de upload. A rota de download é acessível aos clientes que conseguem se conectar ao servidor.

## Protocolos disponíveis

| `SERVER_PROTOCOL` | Conexão | Quando usar |
| --- | --- | --- |
| `http` | HTTP/1.1 sem TLS | Testar a API por HTTP simples |
| `https1` | HTTP/1.1 sobre TLS | Testar um cliente com HTTPS e HTTP/1.1 |
| `https2` | HTTP/2 sobre TLS | Exigir HTTP/2 nas conexões TLS |
| `https-auto` | HTTP/2 ou HTTP/1.1 sobre TLS | Comparar as versões na mesma URL |

Em `https-auto`, o cliente e o servidor negociam a versão durante o handshake TLS via ALPN. O log de cada requisição mostra a versão efetivamente usada. O servidor lê o modo e os certificados na inicialização. Reinicie o processo depois de mudar o modo ou trocar os certificados.

## Executar localmente

Use Node.js 24 e pnpm 11.11 ou superior na linha 11. Para gerar certificados de desenvolvimento, instale também o [mkcert](https://github.com/FiloSottile/mkcert#installation).

Na raiz do projeto, instale as dependências e crie um `.env` a partir de `.env.example`. Em `pnpm-workspace.yaml`, `esbuild` deve estar como `true` dentro de `allowBuilds` para habilitar seu script de instalação.

```sh
pnpm install --frozen-lockfile
```

Este `.env` inicia o servidor em HTTP simples.

```dotenv
NODE_ENV=development
HOST=127.0.0.1
PORT=3937
SERVER_PROTOCOL=http
```

Crie a pasta `downloads/`, se for necessário, e coloque nela um arquivo `sample.txt`. Em seguida, inicie o servidor.

```sh
pnpm dev
```

Abra [a documentação da API](http://127.0.0.1:3937/api/docs) ou acesse `http://127.0.0.1:3937/api/files/sample.txt/download` para baixar o arquivo de exemplo.

Na raiz do projeto, os comandos abaixo compilam a aplicação e executam o JavaScript com as variáveis do `.env`.

```sh
pnpm build
node --env-file=.env build/server.js
```

### Ativar HTTPS

Crie a pasta `certs/` na raiz do projeto. Em seguida, instale a autoridade certificadora local e gere os arquivos que o servidor vai usar.

```sh
mkcert -install
mkcert -cert-file certs/localhost.pem -key-file certs/localhost-key.pem localhost 127.0.0.1
```

Atualize os campos abaixo no `.env` e reinicie `pnpm dev`.

```dotenv
HOST=127.0.0.1
PORT=8443
SERVER_PROTOCOL=https-auto
TLS_CERT_PATH=certs/localhost.pem
TLS_KEY_PATH=certs/localhost-key.pem
```

`HOST` e `PORT` definem o endereço e a porta de escuta. Os caminhos relativos dos certificados partem do diretório em que o processo é iniciado. Mantenha `certs/` fora do controle de versão.

### Conferir a versão HTTP no Windows

Com `SERVER_PROTOCOL=https-auto`, as duas requisições abaixo usam a mesma URL. O comando grava a resposta em um arquivo e imprime a versão HTTP e o status retornado.

```powershell
$url = 'https://127.0.0.1:8443/api/files/sample.txt/download'

curl.exe --ssl-revoke-best-effort --fail --http1.1 --output sample-h1.txt --write-out 'HTTP/%{http_version} %{response_code}\n' $url
curl.exe --ssl-revoke-best-effort --fail --http2 --output sample-h2.txt --write-out 'HTTP/%{http_version} %{response_code}\n' $url
```

As respostas esperadas são `HTTP/1.1 200` e `HTTP/2 200`. Confirme que `curl.exe --version` lista `HTTP2` antes de executar o segundo comando. No navegador, a coluna **Protocol** da aba **Network** mostra `h2` quando a conexão usa HTTP/2.

O parâmetro `--ssl-revoke-best-effort` permite que o Schannel prossiga quando a consulta de revogação do certificado local estiver indisponível. O erro `CRYPT_E_NO_REVOCATION_CHECK` acompanhado de `HTTP/0` indica que a conexão terminou antes de receber uma resposta HTTP.

## API e download de arquivos

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/files/:filename/download` | Baixa um arquivo da pasta `downloads/` |
| `GET` | `/api/health/health` | Confirma que a API está ativa |
| `GET` | `/api/docs` | Abre a interface do Swagger |
| `GET` | `/api/docs/json` | Retorna a especificação OpenAPI |

O parâmetro `filename` representa o nome de um arquivo diretamente em `downloads/`, como `sample.txt`. Use codificação de URL quando houver espaços ou acentos. Por exemplo, `relatório final.pdf` vira `relat%C3%B3rio%20final.pdf`.

| Status | Resultado do download |
| --- | --- |
| `200 OK` | O servidor transmite o arquivo e envia `Content-Disposition: attachment` para indicar o download |
| `400 Bad Request` | O nome recebido pela rota falhou na validação |
| `404 Not Found` | O arquivo solicitado está indisponível na pasta de downloads |

Para disponibilizar outro arquivo, basta copiá-lo para `downloads/` e solicitar o nome correspondente. Isso também funciona com o container em execução, pois a pasta do host está montada no container.

## Executar com Docker

Use Docker Engine com o plugin Compose no Linux ou Docker Desktop no modo de containers Linux no Windows. O `Dockerfile` compila o projeto em uma etapa de build e executa o servidor com Node.js 24 e as dependências de produção. O Fastify atende o TLS dentro do container. O Compose publica a porta e monta `certs/` e `downloads/` como somente leitura.

Antes de subir o container, verifique se `certs/` contém `localhost.pem` e `localhost-key.pem`, se `downloads/` contém o arquivo de teste e se a porta `8443` está livre no host. No `.env` ao lado de `compose.yaml`, defina `SERVER_PROTOCOL=https-auto` para testar HTTPS.

```sh
docker build -t custom-server:1.0.0 .
docker compose up -d --pull never
docker compose logs -f server
```

O endereço padrão é `https://127.0.0.1:8443`. Dentro do container, o Fastify escuta em `0.0.0.0:8443`. A variável `SERVER_BIND_IP` define em qual endereço do host o Docker publica essa porta e usa `127.0.0.1` por padrão.

Para alternar o protocolo, altere `SERVER_PROTOCOL` no `.env` e execute `docker compose up -d --pull never` novamente. Para encerrar o serviço, use `docker compose down`.

### Levar a imagem para outra máquina

Exporte a imagem na máquina onde fez o build.

```sh
docker save -o custom-server-1.0.0.tar custom-server:1.0.0
```

Transfira o `.tar`, `compose.yaml`, os certificados do servidor e a pasta de downloads. Leve também as variáveis do `.env` que quiser aplicar no destino. Coloque `certs/` e `downloads/` ao lado do `compose.yaml` antes de carregar a imagem e iniciar o serviço.

```sh
docker load -i custom-server-1.0.0.tar
docker compose up -d --pull never
```

Escolha a arquitetura da imagem de acordo com o destino. Por exemplo, acrescente `--platform linux/arm64` ao `docker build` para um host ARM64 ou `--platform linux/amd64` para um host x86-64.

### Acessar a partir de outra máquina na rede

1. Defina `SERVER_BIND_IP` no `.env` do host Docker com o IP da interface de rede que receberá as conexões.
2. Gere um certificado que inclua no SAN o IP ou nome DNS que os clientes usarão, além de `localhost` e `127.0.0.1` se também precisar de acesso local. Mantenha os nomes dos arquivos montados em `certs/`.
3. Aplique a configuração com `docker compose up -d --pull never`. Se você trocou apenas os certificados, use `docker compose restart server` para o Fastify carregá-los novamente.
4. Faça o cliente confiar na autoridade que emitiu o certificado. Para um teste com curl no Linux, copie o certificado público da CA, `rootCA.pem`, e passe-o em `--cacert`. A chave da CA (`rootCA-key.pem`) fica na máquina emissora.

No exemplo abaixo, um cliente Linux solicita o arquivo ao servidor `192.168.1.50`.

```sh
curl --cacert ./rootCA.pem --fail --http2 --output sample.txt --write-out 'HTTP/%{http_version} %{response_code}\n' 'https://192.168.1.50:8443/api/files/sample.txt/download'
```