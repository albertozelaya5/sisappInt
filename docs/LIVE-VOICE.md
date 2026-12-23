# Live interview listening

The existing Voice workspace can listen to microphone input or audio shared through
the Windows/Electron system audio picker. Select **System audio**, start listening,
then choose the browser tab or screen that is playing the interviewer's voice and
enable **Share audio** in the picker. Windows may ask for microphone or desktop audio
permission. A visible Listening/Paused status indicates when capture is active.

Audio is segmented after the configured silence interval and sent to the configured
Whisper provider. Completed questions go through the selected AI provider, and turns
in one listening session share the same persisted conversation for context. System
audio answers are displayed but not spoken aloud, preventing answer audio from being
captured as another question. Microphone mode keeps its existing spoken-answer flow.

Pause leaves the capture session open but stops processing audio. Resume starts a
fresh segment. Stop releases the audio stream and cancels pending response work.
