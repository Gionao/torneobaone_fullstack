**IP**:
 34-154-113-9.sslip.io
 
**mailpit:**
- user: admin
- psw: 

docker run --rm \
  -e DOMAIN=prova.example.com \
  -e ACME_EMAIL=davidegiona6002@gmail.com \
  -v $PWD/Caddyfile:/etc/caddy/Caddyfile:ro caddy:2 \
  caddy validate --config /etc/caddy/Caddyfile


Tutto a posto: Ubuntu 24.04, 3,8 GB di RAM, 26 GB liberi e Docker funzionante. Si vede anche che usi Docker senza sudo, quindi il permesso sul gruppo è attivo.

Un dettaglio: lo swap è a 0, e la build di Angular può consumare molta memoria. Per evitare che la build venga interrotta aggiungi 2 GB di swap, è una precauzione che costa solo un po' di disco:

bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h

Alla fine di free -h la riga Swap deve mostrare 2,0Gi.

1. Ricavare IP e dominio di prova
bash
IP=$(curl -s -H "Metadata-Flavor: Google" http://metadata.google.internal/computeMetadata/v1/instance/network-interfaces/0/access-configs/0/external-ip)
echo $IP
echo "$(echo $IP | tr . -).sslip.io"

La seconda riga è il nome da mettere in DOMAIN (per esempio 34-12-56-78.sslip.io). Cambia se riavvii la VM.

2. Portare il codice sul server

Prima controlla che i file Docker generati da Codex siano stati committati e pushati nel repository, altrimenti sul server non ci saranno. Poi:

bash
cd ~
git clone URL_DEL_REPOSITORY torneo
cd torneo
ls

Se il repository è privato, l'URL HTTPS richiede un token. Su GitHub: Settings → Developer settings → Personal access tokens → Fine-grained tokens, con permesso di sola lettura sui contenuti di quel repository. Quando git chiede la password, incolla il token.

Dopo ls devi vedere almeno docker-compose.yml, Caddyfile e .env.example. Se mancano, incollami l'output di ls.

3. Il file .env
bash
cp .env.example .env
nano .env

Imposta almeno:

DOMAIN con il nome sslip.io del passo 1
ACME_EMAIL con la tua email
le password di Postgres (generane una con openssl rand -base64 32)
JWT_SECRET, se esiste, con un altro valore generato nello stesso modo

Le variabili S3 puoi lasciarle vuote per ora, se non provi ancora gli upload: aggiungeremo il bucket dopo. Salva in nano con Ctrl+O, Invio, poi esci con Ctrl+X.

4. Avviare
bash
docker compose up -d --build
docker compose ps
docker compose logs -f caddy

La prima build richiede qualche minuto. Con Ctrl+C esci dai log senza fermare nulla. Cerca nei log di Caddy una riga che dica che il certificato è stato ottenuto, poi apri nel browser https://IL-TUO-NOME.sslip.io.

Se il certificato non si ottiene, o hai fatto più tentativi ravvicinati, l'errore è spesso nei limiti di richieste di Let's Encrypt. Come soluzione di test puoi usare il server di prova di Let's Encrypt, che non conta per quei limiti:

{
    acme_ca https://acme-staging-v02.api.letsencrypt.org/directory
}

Va messo in cima al Caddyfile. Il browser avviserà che il certificato non è attendibile, ma capirai se il resto funziona. Rimuovila prima della produzione.

5. Migrazioni e controlli

Esegui le migrazioni con il comando del tuo progetto (dimmi quale tool usi e ti do il comando esatto), poi:

bash
curl -s https://IL-TUO-NOME.sslip.io/api/health
docker compose logs --tail=50 api

Se qualcosa va storto, incollami docker compose ps e gli ultimi log del servizio che fallisce (docker compose logs --tail=80 NOME_SERVIZIO) e ti dico cosa correggere. Dimmi anche l'URL del repository (se è pubblico) o l'output di ls, così controllo che i file di Codex siano completi.