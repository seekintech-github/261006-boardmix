# Windows signing rollout

Status: integration prepared; no company certificate has been configured or signed release produced.

## Identity and procurement

Use the company's legally validated identity. Publicly trusted Windows code-signing certificates are different from website HTTPS certificates. Confirm China mainland organization eligibility and GitHub Actions integration with the issuing CA before purchasing. Modern certificates generally keep private keys on a hardware token or HSM; do not assume a newly purchased certificate can be exported to PFX.

Microsoft Artifact Signing public-trust eligibility currently does not include China mainland organizations:
https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart

Signing identifies the publisher and protects integrity. It does not guarantee immediate removal of SmartScreen reputation warnings.

## Supported configuration

electron-builder.signed.cjs enables mandatory signing and SHA256 timestamps for electron-builder 26, preserving the application identity and user data directory.

- Existing approved exportable certificate: configure GitHub secret WINDOWS_CERTIFICATE_BASE64 with the PFX base64 and WINDOWS_CERTIFICATE_PASSWORD with its password. Store the complete exact certificate Subject in repository variable WINDOWS_SIGNER_SUBJECT.
- Token/HSM/cloud certificate: integrate the selected vendor's authenticated signing hook through ZHITU_SIGN_HOOK. Its adapter, credentials and runner setup must be implemented after the provider is identified; the provided GitHub workflow does not yet configure this mode.
- Never commit certificates, private keys or passwords; never send them in chat.
- The signing hook must sign every file requested by electron-builder, including application and installer executables, and attach an RFC3161 timestamp.

## Release procedure

1. Complete company validation, configure the selected signing backend and verify it on a Windows build.
2. Increment the next version consistently in package.json, package-lock.json and src/branding.ts. Do not replace the existing unsigned v1.0.2 files.
3. Run Build Windows manually with signed_release enabled. Ordinary pushes only build CI artifacts.
4. The workflow requires valid trusted signatures, exact signer Subject and timestamps for Setup.exe, Portable.exe and ZhiTu.exe extracted from the actual release ZIP.
5. Signature verification generates SHA256SUMS.txt before publication. Invalid or missing signatures stop publication.
6. Test the packaged portable executable and installation on a clean Windows machine. The Electron smoke test covers the application but does not replace an installer acceptance test.

Until credentials are provisioned, the signed-release workflow intentionally stops rather than publishing unsigned files.
