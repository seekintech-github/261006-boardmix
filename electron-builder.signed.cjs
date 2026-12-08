const base = require('./package.json').build;

if (!process.env.ZHITU_SIGNER_SUBJECT) {
  throw new Error('Set ZHITU_SIGNER_SUBJECT to the exact certificate subject before signing.');
}
if (!process.env.WIN_CSC_LINK && !process.env.ZHITU_SIGN_HOOK) {
  throw new Error('Configure an approved signing provider hook or WIN_CSC_LINK before signing.');
}
module.exports = {
  ...base,
  forceCodeSigning: true,
  win: {
    ...base.win,
    signExecutable: true,
    signtoolOptions: {
      publisherName: process.env.ZHITU_SIGNER_SUBJECT,
      signingHashAlgorithms: ['sha256'],
      rfc3161TimeStampServer: 'http://timestamp.digicert.com',
      ...(process.env.ZHITU_SIGN_HOOK ? { sign: process.env.ZHITU_SIGN_HOOK } : {}),
    },
  },
};
