# Wrapper-Offline-MAX

## Text-to-speech

The voice list includes the PRO catalog alongside the existing MAX voices. When
voice names repeat, imported voices receive a numbered suffix; existing MAX
voice IDs remain unchanged. PRO voices use the same online services as PRO,
which may be unavailable or change independently.

PRO voices using the Vampi provider require the `VAMPI_TTS_AUTHORIZATION`
environment variable. The eight PRO voices using the `various` and `tatyana`
providers cannot generate speech because PRO does not implement those providers.