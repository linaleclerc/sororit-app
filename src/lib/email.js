// Envoi d'e-mails via l'API Brevo. Sans clé (en local), le contenu est affiché dans la console.

function echapper(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Prénom avec une majuscule au début de chaque partie (« marie-anne » devient « Marie-Anne »).
// Le reste est gardé tel quel ; l'échappement HTML se fait ensuite dans le gabarit.
export function prenomEmail(prenom) {
  return String(prenom || '').trim().replace(/(^|[\s'-])(\p{Ll})/gu, (_, sep, l) => sep + l.toUpperCase());
}

// Gabarit des e-mails SororIT (HTML compatible messageries : tableaux et styles en ligne).
// Tous les textes sont échappés ici : prénoms et motifs peuvent être passés tels quels.
function gabarit({ apercu = '', titre, paragraphes = [], etapes = null, bouton = null, apresBouton = [], signature = true }) {
  const police = "font-family:Arial,Helvetica,sans-serif;";
  const p = (t) => `<p style="${police}margin:0 0 16px;font-size:16px;line-height:1.6;color:#3a334c;">${echapper(t)}</p>`;
  const blocEtapes = etapes
    ? `<p style="${police}margin:26px 0 12px;font-size:17px;font-weight:700;color:#2a2342;">${echapper(etapes.titre)}</p>
       <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
       ${etapes.liste.map((e, i) => `<tr>
         <td valign="top" style="width:34px;padding:0 0 12px;"><div style="${police}width:24px;height:24px;line-height:24px;border-radius:12px;background:#ece6f6;color:#4b3388;font-size:13px;font-weight:700;text-align:center;">${i + 1}</div></td>
         <td valign="top" style="${police}padding:2px 0 12px;font-size:15px;line-height:1.5;color:#3a334c;">${echapper(e)}</td></tr>`).join('')}
       </table>`
    : '';
  const blocBouton = bouton
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 8px;"><tr><td style="border-radius:999px;background:#4b3388;background-image:linear-gradient(#4b3388,#4b3388);">
         <a href="${echapper(bouton.url)}" style="${police}display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;"><span class="gmail-screen" style="display:inline-block;"><span class="gmail-difference" style="display:inline-block;">${echapper(bouton.texte)}</span></span></a>
       </td></tr></table>
       <p style="${police}margin:0 0 4px;font-size:12px;line-height:1.5;color:#8a849b;">Si le bouton ne fonctionne pas, copie ce lien dans ton navigateur.<br><span style="color:#4b3388;word-break:break-all;">${echapper(bouton.url)}</span></p>`
    : '';
  const blocSignature = signature
    ? `<p style="${police}margin:28px 0 2px;font-size:16px;font-weight:700;color:#2a2342;">À très vite !</p>
       <p style="${police}margin:0;font-size:15px;color:#3a334c;">L'équipe SororIT</p>`
    : '';
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><style>:root{color-scheme:light;supported-color-schemes:light;} u + .body .gmail-screen{background:#000;mix-blend-mode:screen;} u + .body .gmail-difference{background:#000;mix-blend-mode:difference;}</style><title>${echapper(titre)}</title></head>
<body class="body" style="margin:0;padding:0;background-color:#f3f0f9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f3f0f9;">${echapper(apercu)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;background-color:#f3f0f9;"><tr><td align="center" style="padding:28px 14px;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:580px;border-collapse:separate;">
    <tr><td style="background:#2a2342;background-image:linear-gradient(#2a2342,#2a2342);border-radius:18px 18px 0 0;padding:30px 36px 26px;"><div class="gmail-screen"><div class="gmail-difference">
      <div style="${police}font-size:30px;line-height:1;font-weight:800;letter-spacing:-1px;color:#ffffff;">Soror<span style="color:#b9a2ea;">IT</span></div>
      <div style="${police}margin-top:10px;font-size:14px;color:#cfc4e8;">Partager sans comparer, grandir ensemble</div>
    </div></div></td></tr>
    <tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:34px 36px 34px;">
      <h1 style="${police}margin:0 0 18px;font-size:22px;line-height:1.3;font-weight:800;color:#2a2342;">${echapper(titre)}</h1>
      ${paragraphes.map(p).join('')}${blocEtapes}${blocBouton}${apresBouton.map(p).join('')}${blocSignature}
    </td></tr>
    <tr><td style="padding:20px 20px 0;">
      <p style="${police}margin:0;font-size:12px;line-height:1.6;color:#8a849b;text-align:center;">Tu reçois cet e-mail car ton adresse a été utilisée sur SororIT. Si ce n'est pas toi, tu peux l'ignorer.<br>Une question ? Écris-nous à sororit.contact@gmail.com</p>
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

export async function envoyerEmail(env, { a, prenom, sujet, apercu, titre, paragraphes = [], etapes, bouton, apresBouton = [], signature }) {
  const html = gabarit({ apercu, titre, paragraphes, etapes, bouton, apresBouton, signature });
  if (!env.BREVO_API_KEY) {
    const lignes = [
      ...paragraphes,
      ...(etapes ? [etapes.titre, ...etapes.liste.map((e, i) => `${i + 1}. ${e}`)] : []),
      ...(bouton ? [`Lien : ${bouton.url}`] : []),
      ...apresBouton,
    ];
    console.log(`\n[E-MAIL non envoyé, pas de BREVO_API_KEY]\nÀ : ${a}\nSujet : ${sujet}\n${titre}\n${lignes.join('\n')}\n`);
    return true;
  }
  const rep = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'SororIT', email: env.EMAIL_EXPEDITEUR },
      to: [{ email: a, name: prenom || a }],
      subject: sujet,
      htmlContent: html,
    }),
  });
  if (!rep.ok) console.error('Brevo a refusé l\'envoi', rep.status, await rep.text());
  return rep.ok;
}
