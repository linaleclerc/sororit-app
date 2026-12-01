// Envoi d'e-mails via l'API Brevo. Sans clé (en local), le contenu est affiché dans la console.

function echapper(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function gabarit(titre, paragraphes, bouton) {
  const corps = paragraphes.map((p) => `<p style="margin:0 0 14px;line-height:1.6">${echapper(p)}</p>`).join('');
  const lien = bouton
    ? `<p style="margin:24px 0"><a href="${echapper(bouton.url)}" style="background:#35215e;color:#fff;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:600">${echapper(bouton.texte)}</a></p>
       <p style="font-size:12px;color:#6b6178">Si le bouton ne marche pas, copie ce lien : ${echapper(bouton.url)}</p>`
    : '';
  return `<div style="font-family:Arial,sans-serif;color:#211a2c;max-width:520px;margin:auto;padding:24px">
    <p style="font-size:22px;font-weight:700;margin:0 0 20px">Soror<span style="color:#35215e">IT</span></p>
    <h1 style="font-size:18px;margin:0 0 16px">${echapper(titre)}</h1>${corps}${lien}
    <p style="font-size:12px;color:#6b6178;margin-top:28px">Tu reçois cet e-mail car ton adresse a été utilisée sur SororIT. Si ce n'est pas toi, ignore-le.</p></div>`;
}

export async function envoyerEmail(env, { a, prenom, sujet, titre, paragraphes, bouton }) {
  const html = gabarit(titre, paragraphes, bouton);
  if (!env.BREVO_API_KEY) {
    console.log(`\n[E-MAIL non envoyé, pas de BREVO_API_KEY]\nÀ : ${a}\nSujet : ${sujet}\n${paragraphes.join('\n')}${bouton ? `\nLien : ${bouton.url}` : ''}\n`);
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
