# VoiceText – Speech to Text Converter

VoiceText is a lightweight, responsive speech-to-text workspace built with HTML, CSS, and vanilla JavaScript. It uses the browser's Web Speech API for speech recognition and LocalStorage for on-device transcription history. No framework, build step, or package installation is required.

## Features

- Live, continuous speech recognition with interim text and recording timer.
- Recognition language choices: English (India), English (US), Tamil, Hindi, Telugu, Malayalam, and Kannada.
- Editable transcript with word and character counts.
- Copy and download transcripts as `.txt` files.
- Automatic transcription history with date/time, view, copy, delete, and clear-all actions.
- Responsive navigation, light/dark theme, microphone status, and browser error messages.
- Text entry and editing are available even if speech recognition is not supported.

## Run locally

1. Download or clone the project.
2. From the folder containing `index.html`, start a local web server:

   ```bash
   python -m http.server 8000
   ```

3. Visit `http://localhost:8000`.
4. Choose a language, select **Start recording**, and allow microphone access when prompted.

Microphone and speech recognition permissions are generally available on `localhost` and secure HTTPS origins. If you open the file directly and the browser blocks microphone access, use the local server steps above.

## Browser support

Speech recognition uses `SpeechRecognition` or `webkitSpeechRecognition`. Current Chrome and Microsoft Edge offer the broadest support; availability can vary by browser, operating system, language, and browser version. Firefox and Safari may not provide the Web Speech recognition interface. Voice recognition may send audio to the browser provider's online service and usually requires an internet connection. Check your browser's privacy settings and applicable service terms before use.

Text editing, counters, theme selection, copy/download, and locally stored history work independently of speech-recognition support. Transcription history is stored in this browser's LocalStorage; clearing site data removes it.

## Project files

```text
voicetext/
├── index.html
├── style.css
├── script.js
└── README.md
```

## Upload to GitHub

Create a new repository on GitHub, then run these commands from the project directory (replace the URL with your repository URL):

```bash
git init
git add index.html style.css script.js README.md
git commit -m "Build VoiceText speech to text website"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

To publish with GitHub Pages, set the repository's Pages source to the `main` branch and `/ (root)` in **Settings → Pages**. Speech recognition still depends on the visitor's browser support, microphone permission, and network availability.
