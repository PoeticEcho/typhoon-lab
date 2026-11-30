import { distanceKm } from "../vendor/typhoon-lab/simulation/geo.ts";

export const challenges = [
  { id: "natural", title: "자연 발생 태풍을 소멸시키기", icon: "waves",
    goal: "자연적으로 발달해 17 m/s 이상이 된 태풍을 찾아 약화 도구로 소멸시켜요.",
    hint: "자연 발생을 켜고 재생하세요. ‘자연 태풍 찾기’로 중심을 따라가며, 진행 방향 앞에 찬 바다와 건조한 공기를 겹쳐 놓아 보세요.",
    action: "도전 바다에서 시작", insight: "태풍이 열을 얻는 바다와 주변 공기를 바꾸면 약화 속도가 달라져요." },
  { id: "power", title: "강력한 태풍 만들기", icon: "storm",
    goal: "직접 만든 태풍의 모형 최대풍속을 54 m/s 이상으로 키워요.",
    hint: "북서태평양의 따뜻한 외해에 씨앗을 놓고, 이동할 바다에 따뜻한 물·수증기·작은 바람시어를 이어 놓아 보세요.",
    action: "북서태평양으로", insight: "바닷물에서 얻는 열과 습기, 위아래 바람 차이가 강도를 바꿔요." },
  { id: "merge", title: "두 태풍의 합체 관찰하기", icon: "copy",
    goal: "독립적으로 자란 두 태풍이 가까워져 한쪽이 흡수되는 모형 기록을 남겨요.",
    hint: "‘두 씨앗’으로 같은 반구의 가까운 바다에 씨앗을 놓으세요. 둘 다 태풍으로 성장할 때까지 주변 조건을 유지해 보세요.",
    action: "북서태평양으로", insight: "가까운 두 태풍은 서로의 이동에 영향을 주고, 상황에 따라 멀어지거나 합쳐질 수 있어요." },
  { id: "endure", title: "태풍을 24시간 유지하기", icon: "clock",
    goal: "직접 만든 하나의 태풍을 최대풍속 17 m/s 이상으로 연속 24시간 유지해요.",
    hint: "시간을 흘릴 때마다 태풍의 예상 진행 방향을 살펴보고, 앞쪽 바다에 발달 조건을 이어 주세요.",
    action: "북서태평양으로", insight: "태풍은 이동하는 동안 만나는 환경에 따라 계속 강해지거나 약해져요." },
  { id: "survey", title: "두 바다 수온 비교하기", icon: "compass",
    goal: "관측 도구로 같은 시각의 바다 두 곳을 기록해 수온 차이 5°C 이상을 확인해요.",
    hint: "‘지점 관측’으로 육지를 피해 바다 두 곳을 누르세요. 난류와 찬 바다를 비교하거나, 따뜻한 물과 찬물을 놓고 시간이 지난 뒤 비교할 수 있어요.",
    action: "지점 관측 시작", insight: "태풍의 경로를 따라 바다 온도가 어떻게 달라지는지 지도에서 읽을 수 있어요." },
];

export const challengeCount = earned => challenges.filter(item => earned?.[item.id]).length;
export const researchUnlocked = earned => challengeCount(earned) >= 3;

const weakening = new Set(["cool", "dry", "high-shear", "cold-air", "downdraft", "stable-air"]);
const isPlayerStorm = (storm) => storm.sourceLowId > 0 && !storm.record;

export function trackChallenges() {
  const earned = {};
  const steady = new Map();
  const weakened = new Map();
  let archiveIndex = 0;
  return {
    earned,
    step(state, stepHours) {
      for (const storm of state.storms) {
        if (!earned.natural && storm.sourceLowId < 0 && storm.peakWind >= 17 &&
            state.effects.some(effect => effect.id > 0 && weakening.has(effect.type) &&
              effect.ageHours >= 1 && effect.remainingHours > 0 &&
              distanceKm(storm.lon, storm.lat, effect.lon, effect.lat) < effect.radiusKm)) {
          const prior = weakened.get(storm.id);
          weakened.set(storm.id, { latest: state.hours, wind: Math.max(storm.wind, prior?.wind ?? 0) });
        }
        if (!isPlayerStorm(storm)) continue;
        if (!earned.power && storm.wind >= 54) earned.power = "최대풍속 " + storm.wind.toFixed(1) + " m/s";
        if (!earned.endure) {
          if (storm.wind < 17) steady.delete(storm.id);
          else {
            const first = steady.get(storm.id) ?? state.hours;
            steady.set(storm.id, first);
            if (state.hours - first >= 24 - stepHours * 0.001)
              earned.endure = "제" + storm.id + "번 태풍 · 연속 24시간";
          }
        }
      }
      for (const storm of state.stormArchive.slice(archiveIndex)) {
        steady.delete(storm.id);
        const exposure = weakened.get(storm.id);
        if (!earned.natural && storm.sourceLowId < 0 && storm.endReason === "dissipated" &&
            exposure && state.hours - exposure.latest <= 8 && exposure.wind - storm.wind >= 3) {
          earned.natural = "자연 발생 제" + storm.id + "번 · 최대 " + storm.peakWind.toFixed(1) + " m/s → 소멸";
        }
        weakened.delete(storm.id);
        if (!earned.merge && storm.endReason === "merged" && storm.mergedIntoId) {
          earned.merge = "제" + storm.id + "번 → 제" + storm.mergedIntoId + "번에 흡수";
        }
      }
      archiveIndex = state.stormArchive.length;
    },
  };
}

export function surveyDifference(first, second) {
  if (!first || first.tick !== second.tick || first.land || second.land) return null;
  if (distanceKm(first.lon, first.lat, second.lon, second.lat) < 30) return null;
  return Math.abs(first.temp - second.temp);
}
