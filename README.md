# Goanimate Local

## Getting started

The app opens on the home page. Select **Start** to open your video list,
where you can manage videos or create a new one.

Use **Upload** to import a video or starter ZIP. Uploaded starters appear
under **Starters** in the video list.

## Text-to-speech

The voice list includes the PRO catalog alongside the existing MAX voices. When
voice names repeat, imported voices receive a numbered suffix; existing MAX
voice IDs remain unchanged. PRO voices use the same online services as PRO,
which may be unavailable or change independently.

PRO voices using the Vampi provider require the `VAMPI_TTS_AUTHORIZATION`
environment variable. The eight PRO voices using the `various` and `tatyana`
providers cannot generate speech because PRO does not implement those providers.