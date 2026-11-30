# 태풍아 불어라! | 교육용 그림 에셋 제작 목록

아이의 눈이 따라갈 대상은 수면에서 떠나는 작은 점, 구름 꼭대기, 바람 두 층의 화살표, 마지막으로 한 바퀴 이어지는 바람길이다. 그림 제작과 과학 검수는 이 네 대상이 어린이 손가락으로 짚을 만큼 또렷한지부터 확인한다.

## 납품 목록

대표 그림·인물과 미션 삽화 아홉 장은 실제 앱용 WebP 파일로 제작했다. 바람의 세기·방향, 구름의 기울기, 현재 태풍 단계처럼 실험에서 달라지는 정보는 같은 실험의 모형값과 연결한 장면에 표시한다. 고정 삽화는 미션의 주제를 알려 준다.

| 우선 | 현재 파일·크기 | 무엇을 그렸는지 | 배치·안전 여백 | 화면에서 대신 읽을 수 있는 말 |
|---|---|---|---|---|
| P0 | `public/art/weather-station.webp` · 1942×809 | 북서태평양의 작은 부이, 망원경, 목에 주황 스카프를 두른 관측원 모리 | 홈 대표 장면. 왼쪽 약 43%의 잔잔한 하늘과 바다에 제목을 둔다. 오른쪽 70~87%의 모리·망원경이 잘리지 않게 좁은 화면의 초점을 조정한다. | “바다 위 관측 부이에서 모리가 망원경으로 하늘을 보고 있어.” |
| P0 | `public/art/mori.webp` · 440×440 | 크림빛 깃털과 주황 스카프의 바닷새 | 대화·힌트의 화자. 원형 자르기 안에 얼굴과 눈을 둔다. 대사 옆에 ‘모리’를 표기한다. | “관측원 모리” |
| P0 | `public/art/mongsil.webp` · 440×440 | 둥근 구름 모양의 어린 관찰자, 푸른 그림자 | 대화의 짝 화자. 모리와 같은 배율로 사용한다. 말하는 몽실과 실험 대상으로 그린 구름을 구별한다. | “구름 친구 몽실” |
| P0 | `public/art/mission-1.webp` · 480×480 | 햇볕이 비추는 따뜻한 바다 | 1번 미션 썸네일. 한쪽만 뜨겁게 타오르는 이미지 없이 햇살과 수면을 보여 준다. | “햇살을 받는 바다” |
| P0 | `public/art/mission-2.webp` · 480×480 | 바다 위에서 키가 자란 적운 | 2번 미션 썸네일. 구름 꼭대기의 둥근 윤곽이 작게 봐도 읽히게 한다. | “높이 자라는 구름” |
| P0 | `public/art/mission-3.webp` · 480×480 | 위도선을 볼 수 있는 작은 지구본 | 3번 미션 썸네일. 아이콘으로 줄여도 구의 윤곽과 적도선이 보이게 한다. | “적도와 위도를 살펴보는 지구본” |
| P0 | `public/art/mission-4.webp` · 480×480 | 위쪽이 한쪽으로 밀린 구름 | 4번 미션 썸네일. 시선이 구름 밑에서 꼭대기까지 따라가게 여백을 둔다. | “옆으로 기운 구름” |
| P0 | `public/art/mission-5.webp` · 480×480 | 위에서 본 성숙한 태풍 | 5번 미션 썸네일. 달성 목표의 예시로 쓴다. 갓 생긴 열대저압부 모습은 모형 장면이 따로 보여 준다. | “위에서 본 태풍의 구름띠” |
| P0 | `public/art/notebook.webp` · 480×480 | 관찰 메모가 담긴 펼친 수첩 | 내 발견·관찰 수첩의 표지 그림. 실제 실험값은 UI 텍스트 및 모형 그림으로 그린다. | “펼쳐 둔 관찰 수첩” |

화자 이름 또는 카드 제목이 그림과 같은 정보를 곧바로 읽어 주면 그 그림에는 빈 대체 텍스트를 적용한다. 그림이 유일한 정보일 때는 마지막 열의 짧은 설명을 쓴다. 대표 그림의 옅은 하늘 위 글자는 실제 iPad 화면 밝기를 낮춘 상태에서도 읽을 수 있어야 한다.

## 같은 그림체로 다시 제작하기

용지에 묽은 구아슈와 색연필로 그린 어린이 자연관찰 수첩을 기준으로 한다. 바다의 밝은 청록, 남색 윤곽, 따뜻한 크림색, 주황 스카프의 배색을 유지한다. 그림 안 글자는 비워 두어 한국어가 흐려지지 않게 한다. 지도 좌표, 화살표, 풍속계와 단계 라벨은 앱이 그린다.

**공통 생성 프롬프트**  
*Original children's natural-science field journal illustration, tactile cut-paper gouache and subtle dry-brush grain, simple silhouettes, clear shapes at small size, turquoise Pacific water, soft seafoam sky, cream paper, deep navy fine contours and a restrained tangerine accent, gentle afternoon light, no lettering, no numerals, no watermark. Keep the subject within the indicated safe area.*

| 파일 | 공통 프롬프트 뒤에 붙일 장면 지시 | 시안 검수 포인트 |
|---|---|---|
| `weather-station.webp` | Wide panoramic ocean. Quiet empty sky and water on the left. On the far right, an ivory seabird with a small orange neckerchief operates a brass telescope on a coral weather buoy. Include a distant low island. | 본문이 놓이는 왼쪽 여백과 모리의 눈·망원경을 동시에 살린다. 넓은 배경과 모리의 크기 비율을 먼저 맞춘다. |
| `mori.webp` | Centered portrait of the same ivory seabird observer; small dark attentive eyes, friendly beak, orange neckerchief, relaxed pose, circle-safe margins. | 홈 모리와 부리·스카프 모양을 맞춘다. 표정은 답을 강요하지 않는 호기심이다. |
| `mongsil.webp` | Centered portrait of a small cream cumulus-shaped companion with pale blue underside, curious eyes, soft cloud edges, calm attentive expression, circle-safe. | 회오리나 실제 저기압 기호를 캐릭터 얼굴에 넣지 않는다. |
| `mission-1.webp` | Sunlit open water with inviting, warm light on quiet rippled sea, clear horizon, focused composition. | 따뜻한 바다에서도 끓는 물이나 가시적인 흰 수증기 기둥처럼 표현하지 않는다. |
| `mission-2.webp` | One small ocean cumulus growing upward into a taller tuft, soft white crown over a turquoise horizon. | 둥근 구름방울·거친 바람선과 성숙한 태풍 눈을 혼합하지 않는다. |
| `mission-3.webp` | A tactile tabletop globe, a simple readable equator and latitude grid with no written place labels, friendly classroom atmosphere. | 적도와 경선을 다른 방향으로 읽을 수 있다. 실제 비교 지점 표기는 지도 코드에 둔다. |
| `mission-4.webp` | Side view of a single cumulus, base remaining near its source, upper cloud canopy displaced sideways by horizontal upper wind. | 수증기 자체가 불꽃이나 토네이도 깔때기처럼 보이지 않게 한다. |
| `mission-5.webp` | A mature northwest Pacific tropical cyclone seen from above, coherent curved cloud bands over open teal sea, quiet dry-brush details. | 자연스러운 구름띠에 집중한다. 회전 방향의 정답은 움직이는 지도 화살표가 전달한다. |
| `notebook.webp` | Open children's observation notebook with simple sea, cloud and wind doodles; blank spaces for notes, no legible writing. | 삽화 속 숫자나 가짜 결과가 실제 관찰 기록처럼 보이지 않아야 한다. |

제작 원본은 대표 장면 가로 2000px 이상, 인물·카드 한 변 900px 이상을 권장한다. 표시용 크기로 내린 뒤 색공간은 sRGB, 배경을 포함하는 위 파일은 RGB WebP로 출력한다. 둥근 아바타 마스크와 UI 그림자는 코드에 둔다. 원본을 새로 만들 때는 전체 구도 시안, 작은 크기 미리보기, 최종 내보내기 순으로 검수한다.

## 모형으로 움직이는 교육 그림

다음 항목은 배경 이미지 제작 수량에 더하지 않는다. 같은 소재로 실험 결과가 매번 달라지도록 캔버스 장면에서 그리는 교육 요소다. `src/visual/scene.js`의 위보기·옆보기, 모형 입력과 작은 화면 규칙을 함께 검수한다.

| 장면 요소 | 그리는 순서·상태 | 사용하는 화면 | 판독 기준 |
|---|---|---|---|
| 수면과 수증기 표식 | 하늘·수면을 먼저 놓고, 수온에 따라 바뀌는 점을 위로 이동시킨다. | 튜토리얼 2, 미션 1·5, 자유 실험 | 24°C와 29°C 모두 표식이 생긴다. 같은 관찰 시간에 따뜻한 쪽의 상대 증발 표시가 크다. 점은 보이지 않는 수증기의 모식 표식이다. |
| 구름방울·구름의 지속 | 표식이 응결하는 높이에 구름과 작은 물방울을 겹치고 습한 조건의 지속도와 크기를 반영한다. | 튜토리얼 3~4, 미션 2 | 중층 공기가 마른 경우 구름이 흐려지고 촉촉한 경우 더 오래 남는 차이를 확인한다. |
| 응결열 | 물방울이 모인 곳 가까이에 짧은 따뜻한 표시를 겹친다. | 튜토리얼 4, 미션 2의 단면 | 구름 변화 없이 바다 전체에 열이 번쩍이거나, 실제 번개처럼 불규칙하게 번쩍이지 않게 한다. |
| 낮은 곳·높은 곳의 바람 | 서로 다른 높이에 같은 기준으로 수평 화살표 두 개를 그린다. | 튜토리얼 7~8, 미션 4 | 하층 바람이 같은 두 기록에서 상층 화살표가 달라지는지, 태풍 최대풍속 계기와 혼동되지 않는지 확인한다. |
| 아래 중심과 구름의 어긋남 | 아래 중심을 기준선에 고정하고, 시어가 클수록 구름 윗부분을 바람이 향하는 쪽으로 옮긴다. | 튜토리얼 7~8, 미션 4·5 | 아이가 “밑은 여기, 꼭대기는 저기”라고 두 점을 짚을 수 있어야 한다. |
| 위도·위치와 바다/육지 | 북쪽을 위로 두고 적도선, 위도선, 실험 위치와 표면 종류를 구별한다. | 튜토리얼 5~6, 미션 3·5, 자유 실험 | 적도와 북위 16° 두 지점을 색의 도움 없이 찾을 수 있어야 한다. 지도는 교육용 지역 모식도다. |
| 형성 전 구름에서 닫힌 하층 순환까지 | 흩어진 구름과 바람 자국을 먼저 보이고, 조직도가 증가하면 중심 둘레의 흐름을 이어 그린다. | 튜토리얼 5~10, 미션 3·5 | 북반구 지도에서 화살표 머리가 중심 쪽으로 모이며 반시계 방향을 가리키는지 확인한다. |
| 발달한 태풍과 약화 | 모형 단계·바람·구름 조직도를 읽어 구름 중심과 띠를 표시한다. 강하게 조직된 경우만 눈을 표현할 수 있다. | 튜토리얼 10~12, 미션 5·자유 실험 | 약한 씨앗·열대저압부에서 눈을 요구하지 않는다. 약화는 이미 형성된 같은 태풍에서 점진적으로 관찰한다. |

각 요소는 기기의 픽셀 밀도에 맞춰 다시 그린다. 좁은 폭에서는 라벨을 줄이고 색과 모양만으로 읽히는 상·하층 화살표와 기준선을 우선한다. 단계 정보는 캔버스 바깥의 접근 가능한 텍스트에도 내보낸다.

## 교체·추가 제작이 필요할 때

현재 아홉 장은 첫 버전에 들어간 정지 그림이다. 아래는 사용자 테스트 결과로 필요성이 생길 때 추가할 **후속 제작안**이다. 경로는 제작 요청서에서 쓸 예정 이름이다.

| 우선 | 예정 묶음 | 필요한 파일과 상태 | 제작·합성·대체 텍스트 기준 |
|---|---|---|---|
| P1 | 질문과 발견 표정 | `art/expressions/mori-listen.webp`, `mori-discover.webp`, `mongsil-wonder.webp`, `mongsil-notice.webp` · 각 512×512 RGBA | 기존 아바타를 참조해 얼굴과 광원을 고정한다. 눈과 부리·미소만 구분한다. 화자 이름과 대사가 의미를 전달한다. |
| P1 | 수증기와 구름방울을 잇는 확대 삽화 | `art/details/condensation.webp` · 1200×800, 배경·수면 위 표식·구름방울·온기 레이어 | “수증기 → 냉각 → 물방울 → 열 방출” 네 개념이 과밀할 때 한 컷씩 밝힌다. 텍스트와 화살표는 UI가 얹는다. |
| P1 | 관찰 도장 | `art/stamps/evaporation.webp`, `moisture.webp`, `latitude.webp`, `wind.webp`, `typhoon.webp` · 각 256×256 RGBA | 같은 잉크 농도와 원형 여백으로 통일한다. 도장마다 온도계·물방울·지구본·두 바람·나선 등 다른 모양을 쓴다. |
| P2 | 말풍선용 인물 동작 | `art/poses/mori-telescope.webp`, `mongsil-notebook.webp` · 각 800×800 RGBA | 망원경·수첩·얼굴을 분리해도 가장자리가 깨끗해야 한다. 읽는 동안 캐릭터가 반복해서 흔들리지 않는다. |

## 그림 인수 절차

1. 원본 크기, 파일명, 잘린 부분과 색을 먼저 본다. 대표 그림·화자·미션 썸네일은 큰 화면과 작은 카드 크기를 함께 검수한다.
2. 4번 미션을 옆보기에서 멈춘 채 그림만 보고 위·아래 두 화살표, 아래 중심, 밀린 구름을 차례로 짚어 본다. 1번 미션에서는 수증기 점과 보이는 구름방울을 구별해 본다.
3. 실제 모형에서 강한 시어와 약한 시어, 적도와 북위 16°, 차가운 바다와 따뜻한 바다의 같은 시각 캡처를 비교한다. 썸네일의 연출로 실험 결과를 채점하지 않는다.
4. 가로·세로, 음소거, 동작 줄이기, VoiceOver에서 의미가 남는지 확인한다. ‘태풍 단계, 모형 최대풍속, 바람 차이, 바꾼 조건’을 읽어 주는 텍스트를 실험 화면과 일치시킨다.
5. 외부 사진·지도·소리를 새로 도입할 때는 저작자, 출처, 파일별 이용 조건, 편집 내역을 같은 납품 묶음에 둔다. 태풍랩 원작의 조건은 원작 저작권 안내에서 확인한다. [Typhoon Lab 저작권 안내](https://github.com/TypoStudio/typhoon-lab/blob/50e307072c00f9d5b977c12f2080ce4ddd2900e0/COPYRIGHT.md)

### A·B 결과 그림과 눈금

미션 1~4의 큰 장면과 선택지 썸네일은 동일한 장면 그리기 함수를 사용한다. 두 조건에 같은 시각과 강조 배율을 적용한다. 증발은 움직이는 점의 수와 명암, 구름 양은 구름 높이, 위도는 바람길의 휘어짐, 위아래 바람 차이는 기준선에서 밀린 구름 꼭대기로 비교한다. 점은 보이지 않는 수증기를 표현한 기호다. 열 칸 눈금은 시뮬레이션 값을 읽기 쉽게 표시한 상대 척도다.

한국어 이야기 음성은 [Supertonic 2](https://huggingface.co/onnx-community/Supertonic-TTS-2-ONNX)로 미리 합성했다. 모리는 M1, 몽실은 F1을 사용한다. 재생할 대사와 화자는 `src/content/voice-tracks.json`에 고정하며 파일은 `public/voices/`에 둔다.
