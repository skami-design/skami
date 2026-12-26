// Odeslání poptávky z webu e-mailem přes Seznam.cz SMTP.
// Přihlašovací údaje jsou jen v proměnných prostředí na Vercelu:
//   SEZNAM_EMAIL         – adresa schránky na Seznamu (odesílatel i příjemce)
//   SEZNAM_APP_PASSWORD  – heslo pro aplikace vygenerované v nastavení Seznamu
const nodemailer = require('nodemailer');

const TYPY = {
  kontakt: {
    predmet: (d) => `Poptávka z webu: ${d.jmeno}`,
    pole: [['jmeno', 'Jméno'], ['email', 'E-mail'], ['znacka', 'Značka'], ['zprava', 'Zpráva'], ['cas', 'Čas na hovor']],
    povinne: ['jmeno', 'email', 'zprava'],
  },
  audit: {
    predmet: (d) => `Objednávka auditu: ${d.jmeno} (${d.balicek || ''})`,
    pole: [['jmeno', 'Jméno'], ['email', 'E-mail'], ['instagram', 'Instagram'], ['balicek', 'Balíček'], ['zprava', 'Co ji trápí']],
    povinne: ['jmeno', 'email', 'instagram', 'balicek'],
  },
};

const ciste = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '<br>');

module.exports = async (req, res) => {
  if (req.method === 'GET') return res.status(200).json({ funkce: 'běží', nastaveni: Boolean(process.env.SEZNAM_EMAIL && process.env.SEZNAM_APP_PASSWORD) });
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  let d = req.body || {};
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { d = {}; } }

  // Past na roboty: skryté pole vyplní jen robot. Tváříme se, že prošlo.
  if (d._gotcha) return res.status(200).json({ ok: true });

  const typ = TYPY[d.typ];
  if (!typ) return res.status(400).json({ ok: false, chyba: 'typ' });

  const data = {};
  for (const [k] of typ.pole) data[k] = ciste(d[k], k === 'zprava' ? 4000 : 200);
  for (const k of typ.povinne) if (!data[k]) return res.status(400).json({ ok: false, chyba: 'chybi ' + k });
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(data.email)) return res.status(400).json({ ok: false, chyba: 'email' });
  if (d.souhlas !== true && d.souhlas !== 'ano') return res.status(400).json({ ok: false, chyba: 'souhlas' });

  const { SEZNAM_EMAIL, SEZNAM_APP_PASSWORD } = process.env;
  if (!SEZNAM_EMAIL || !SEZNAM_APP_PASSWORD) return res.status(500).json({ ok: false, chyba: 'nastaveni' });

  const radky = typ.pole.filter(([k]) => data[k]).map(([k, n]) => [n, data[k]]);
  const text = radky.map(([n, v]) => `${n}: ${v}`).join('\n\n');
  const telo = radky.map(([n, v]) => `<p><b>${n}:</b><br>${html(v)}</p>`).join('');

  try {
    const t = nodemailer.createTransport({
      host: 'smtp.seznam.cz', port: 465, secure: true,
      auth: { user: SEZNAM_EMAIL, pass: SEZNAM_APP_PASSWORD },
    });
    await t.sendMail({
      from: `"Web SKAMI Design" <${SEZNAM_EMAIL}>`,
      to: SEZNAM_EMAIL,
      replyTo: { name: data.jmeno, address: data.email },
      subject: typ.predmet(data).replace(/[\r\n]+/g, ' ').slice(0, 180),
      text: text + '\n\n— odesláno z webu skami.cz',
      html: telo + '<p style="color:#888">Odesláno z webu skami.cz. Stačí odpovědět na tento e-mail.</p>',
    });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('odeslani selhalo', e && e.code, e && e.message);
    return res.status(502).json({ ok: false, chyba: 'odeslani-' + ((e && (e.responseCode || e.code)) || 'neznamo') });
  }
};
