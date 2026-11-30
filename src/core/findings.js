export const comparisonFields = {
  temp: {
    label: "바다 온도",
    choice: "바다 온도",
    icon: "sun",
    min: 22,
    max: 32,
    step: 1,
    unit: "°C",
  },
  humidity: {
    label: "공기 속 물기",
    choice: "공기 속 물기",
    icon: "drop",
    min: 35,
    max: 95,
    step: 5,
    unit: "%",
  },
  shear: {
    label: "위아래 바람 차이",
    choice: "위아래 바람 차이",
    icon: "wind",
    min: 0,
    max: 25,
    step: 1,
    unit: " m/s",
  },
  seeded: {
    label: "구름 씨앗",
    choice: "구름 씨앗",
    icon: "storm",
    min: 0,
    max: 1,
    step: 1,
    unit: "",
  },
};
export function evidence(a, b) {
  const rules = [
    [
      "wind",
      0.6,
      "어느 실험에서 중심 부근의 바람이 더 셌을까?",
      "중심 부근의 바람이 더 셌어.",
    ],
    [
      "organization",
      0.085,
      "어느 쪽에서 바람이 한 중심으로 더 잘 모였을까?",
      "바람이 한 중심으로 더 잘 모였어.",
    ],
    [
      "cloud",
      0.055,
      "어느 실험에 구름이 더 많이 남았을까?",
      "구름이 더 많이 남았어.",
    ],
    [
      "offset",
      0.055,
      "어느 쪽 구름이 아래 중심에서 더 멀리 밀렸을까?",
      "구름이 중심에서 더 멀리 밀려났어.",
    ],
    [
      "evaporation",
      0.04,
      "어느 바다에서 더 많은 수증기가 올라갔을까?",
      "더 많은 수증기가 올라갔어.",
    ],
  ];
  for (const [key, delta, question, finding] of rules)
    if (Math.abs(a[key] - b[key]) >= delta)
      return { question, finding, best: b[key] > a[key] ? 1 : 0, key };
  return null;
}
