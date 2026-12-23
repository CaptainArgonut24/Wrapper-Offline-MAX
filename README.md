# Wrapper-Offline-MAX

## Getting started

The app opens on the home page. Select **Start** to open your video list,
where you can manage videos or create a new one.

## Text-to-speech

The voice list includes the PRO catalog and selected DanielBitten voice-pack
voices alongside the existing MAX voices. Imported names are numbered when
needed and identify their source in parentheses; existing voice IDs remain
unchanged. MAX already includes ReadLoud voices and Bing Translator voices via
LazyPy, plus Brian and Joanna through LazyPy's StreamElements service. PRO and
DanielBitten voices also use GoSpeech and STAR. These online
services receive the text entered and may be unavailable or change independently.

Only voice-pack entries with identifiable implemented routes have been added:
four voices currently listed by STAR and eight iSpeech voices through GoSpeech.
Other pack entries overlap existing providers, refer to unimplemented providers,
or are no longer listed by STAR. LazyPy's Bing Translator provider returned an
authentication error during testing and may currently be unavailable.

PRO voices using the Vampi provider require the `VAMPI_TTS_AUTHORIZATION`
environment variable. The eight PRO voices using the `various` and `tatyana`
providers cannot generate speech because PRO does not implement those providers.