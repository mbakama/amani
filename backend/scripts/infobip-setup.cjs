// Cree l'application 2FA et le modele de SMS chez Infobip, puis ecrit leurs ID dans .env.
// Usage : npm run infobip:setup   (apres avoir rempli INFOBIP_BASE_URL et INFOBIP_API_KEY)
const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');

const envPath = process.env.AMANI_ENV_FILE || path.join(__dirname, '..', '.env');

function saveId(name, value) {
  const text = fs.readFileSync(envPath, 'utf8');
  const line = new RegExp(`^${name}=[^\\r\\n]*`, 'm'); // garde les fins de ligne Windows
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const next = line.test(text)
    ? text.replace(line, () => `${name}=${value}`)
    : `${text}${text.endsWith('\n') ? '' : eol}${name}=${value}${eol}`;
  fs.writeFileSync(envPath, next);
}

async function main() {
  const env = dotenv.parse(fs.readFileSync(envPath));
  const host = (env.INFOBIP_BASE_URL || '').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const key = (env.INFOBIP_API_KEY || '').trim();
  if (!host || !key) {
    throw new Error('Remplis INFOBIP_BASE_URL et INFOBIP_API_KEY dans backend/.env, puis relance.');
  }

  const post = async (route, body) => {
    const res = await fetch(`https://${host}${route}`, {
      method: 'POST',
      headers: { Authorization: `App ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const error = data?.requestError?.serviceException;
      const hint = { 401: ' Verifie la cle API.', 403: " La cle n'a pas le droit d'utiliser la 2FA." }[res.status] || '';
      throw new Error(`Infobip a repondu ${res.status} : ${error?.text || error?.messageId || 'erreur inconnue'}.${hint}`);
    }
    return data;
  };

  let appId = (env.INFOBIP_2FA_APP_ID || '').trim();
  if (appId) console.log('Application 2FA deja configuree.');
  else {
    const app = await post('/2fa/2/applications', {
      name: 'Amani - mot de passe oublie',
      enabled: true,
      configuration: {
        pinAttempts: 5,
        allowMultiplePinVerifications: false,
        pinTimeToLive: '10m',
        verifyPinLimit: '1/1s',
        sendPinPerApplicationLimit: '200/1d',
        sendPinPerPhoneNumberLimit: '3/1d',
      },
    });
    appId = app?.applicationId;
    if (!appId) throw new Error("Infobip n'a pas renvoye d'applicationId.");
    saveId('INFOBIP_2FA_APP_ID', appId);
    console.log('Application 2FA creee.');
  }

  if ((env.INFOBIP_2FA_MESSAGE_ID || '').trim()) console.log('Modele de SMS deja configure.');
  else {
    const sender = (env.INFOBIP_SENDER || '').trim();
    const template = await post(`/2fa/2/applications/${encodeURIComponent(appId)}/messages`, {
      pinType: 'NUMERIC',
      pinLength: 6,
      messageText: 'Amani : ton code est {{pin}}. Valable 10 min. Ne le partage avec personne.',
      ...(sender ? { senderId: sender } : {}),
    });
    if (!template?.messageId) throw new Error("Infobip n'a pas renvoye de messageId.");
    saveId('INFOBIP_2FA_MESSAGE_ID', template.messageId);
    console.log('Modele de SMS cree.');
  }
  console.log('Termine. Redemarre le backend pour activer les SMS.');
}

main().catch((err) => {
  console.error(`ECHEC : ${err.message}`);
  process.exitCode = 1;
});
