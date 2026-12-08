const path = (name: string) => `/academy/charte/${name}.webp`;

export const academyCharte = {
  soulignement: path("soulignement-1"),
  fleche: path("fleche-1-anthracite"),
  forme: path("formes-3-jaune"),
  soleil: path("soleil-texture"),
} as const;
