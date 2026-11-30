# 태풍아 불어라! 목소리 작업실

모리는 Supertonic 2의 M1, 몽실은 F1을 사용합니다. 앱의 기존 음성과 같은 모델 버전, 화자 프리셋, 기본 속도를 사용합니다. 모델이 한국어 대사를 음성 파형으로 바꾸고 MP3 인코더가 파형을 모노 64 kbps 파일로 저장합니다. 모델의 합성 결과에는 매번 작은 차이가 생길 수 있습니다.

## 페이지에서 기존 대사 바꾸기

1. [목소리 작업실](https://typhoon.zap15.chatgpt.site/tts/)에서 기존 대사를 선택하세요. 원본을 바로 들어볼 수 있고, 편집할 문장과 화자도 자동으로 채워집니다.
2. 문장을 수정하고 **MP3 만들기**를 누르세요. 들어 본 뒤 원래 파일명으로 내려받을 수 있습니다.
3. 앱 소스의 `src/content/tutorial.js` 또는 `src/content/missions.js`에서 화면 문구를 고칩니다. 다른 안내 문구는 해당 화면 코드에서 찾습니다.
4. `src/content/voice-tracks.json`의 해당 파일 ID에 연결된 `text`와 `speaker`를 일치시키고, `public/voices/`의 같은 이름 MP3를 교체합니다. 앱은 표시 문장과 화자가 일치하는 음성을 찾아요.
5. `npm test`와 `npm run build`를 실행합니다. 사이트에 반영하려면 새 빌드를 배포합니다.

[GitHub용 소스 ZIP](../downloads/typhoon-lab-edu-v0.1.zip)

## 브라우저 JavaScript API

사이트의 코드에서는 아래처럼 호출하면 됩니다. 다른 프로젝트에서 쓰려면 소스 ZIP의 `public/tts/` 모듈을 해당 브라우저 앱과 같은 출처에 두세요. 반환값은 `audio/mpeg` Blob입니다.

```js
import { synthesize } from "/tts/client.js";

const mp3 = await synthesize({ text: "구름의 움직임을 따라가 볼까?", voice: "mongsil" });
const link = document.createElement("a");
link.href = URL.createObjectURL(mp3);
link.download = "line-18.mp3";
link.click();
setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
```

브라우저는 첫 요청에서 모델을 내려받고, 같은 페이지의 다음 호출에서 모델을 재사용합니다. 생성을 시작하기 전에는 외부 모델을 내려받지 않습니다.

## 로컬 HTTP API

소스 ZIP을 푼 폴더에서 Node.js 22.13 이상으로 다음 명령을 실행하세요. 의존성은 CPU 실행에 필요한 버전으로 설치합니다.

```sh
npm ci --prefix tools/tts-api --ignore-scripts
npm run tts:api
```

다른 터미널에서 JSON을 POST하면 MP3를 받습니다. HTTP 서버는 이 컴퓨터의 `127.0.0.1`에서 실행됩니다. 기본 포트는 `8787`입니다.

```sh
curl --fail-with-body http://127.0.0.1:8787/api/tts \
  -H 'Content-Type: application/json' \
  --data '{"text":"구름의 움직임을 따라가 볼까?","voice":"mongsil"}' \
  -o line-18.mp3
```

| JSON 필드 | 값 |
| --- | --- |
| `text` | 읽을 한국어 문장. 최대 600자 |
| `voice` | `mori`(기본값) 또는 `mongsil` |
| `speed` | 0.8~1.2 사이의 숫자. 모리 기본 0.98, 몽실 기본 1.03 |

첫 생성은 모델 다운로드가 끝난 뒤 시작합니다. HTTP 오류는 `{"error":"..."}` 형식으로 반환합니다.

### 여러 대사를 한꺼번에 저장

아래 예제를 `generate-voices.mjs`에 저장한 뒤 API가 실행 중인 상태에서 `node generate-voices.mjs`를 실행하세요. 지정한 파일명으로 MP3를 차례로 저장합니다. 같은 이름의 파일이 있으면 해당 파일에서 멈춥니다.

```js
import { writeFile } from "node:fs/promises";

const lines = [
  {file:"new-mori.mp3", text:"오늘 바다는 포근해.", voice:"mori"},
  {file:"new-mongsil.mp3", text:"구름이 점점 커지고 있어!", voice:"mongsil"},
];
for (const {file, ...speech} of lines) {
  const response = await fetch("http://127.0.0.1:8787/api/tts", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify(speech),
  });
  if (!response.ok) throw new Error(await response.text());
  await writeFile(file, new Uint8Array(await response.arrayBuffer()), {flag:"wx"});
  console.log(file);
}
```

[Supertonic 2 모델 카드와 라이선스](https://huggingface.co/onnx-community/Supertonic-TTS-2-ONNX)
