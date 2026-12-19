// Directorate hydrography plate, shared by the observatory and the field notebook.
export function gaiaChart() {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 1000;
  const c = canvas.getContext("2d")!,
    ink = "#9ccbc0",
    gold = "#ffbc67",
    pale = "#f2e5c9";
  function line(
    x: number,
    y: number,
    u: number,
    v: number,
    color = ink,
    w = 1,
  ) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function label(s: string, x: number, y: number, f = 22, color = ink) {
    c.font = "bold " + f + "px monospace";
    c.fillStyle = color;
    c.fillText(s, x, y);
  }
  function disc(x: number, y: number, r: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function sun(x: number, y: number) {
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16,
        r = j % 4 ? 24 : 33;
      line(
        x + Math.sin(a) * 16,
        y + Math.cos(a) * 16,
        x + Math.sin(a) * r,
        y + Math.cos(a) * r,
        gold,
        2,
      );
    }
    disc(x, y, 13, gold);
  }
  c.fillStyle = "#081f25";
  c.fillRect(0, 0, 1600, 1000);
  for (let i = 0; i < 1600; i += 25) {
    line(0, i, 1600, i, "#47767839");
    line(i, 0, i, 1000, "#47767839");
  }
  c.strokeStyle = ink;
  c.strokeRect(22, 22, 1556, 956);
  label("D–6     /     GAIA", 62, 87, 46, pale);
  label("CROSS SECTION     •     PLATE  04", 63, 130, 21, gold);
  label("SURVEY  03      /      EYES ONLY", 1118, 79, 21, gold);
  c.beginPath();
  c.ellipse(710, 598, 563, 343, 0, 0, Math.PI);
  c.strokeStyle = gold;
  c.lineWidth = 4;
  c.stroke();
  for (let i = 0; i < 23; i++)
    line(
      155 + i * 54,
      866 + 17 * Math.sin(i * 3),
      175 + i * 54,
      815 + 30 * Math.sin(i * 2),
      ink,
    );
  for (const [index, [y, r]] of [
    [136, 75],
    [352, 140],
    [680, 188],
  ].entries()) {
    const x = 710;
    const glow = c.createRadialGradient(x - r * 0.28, y - r * 0.3, 0, x, y, r);
    glow.addColorStop(0, "#255460");
    glow.addColorStop(1, "#081820");
    c.fillStyle = glow;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.clip();
    for (let k = -4; k <= 4; k++) {
      c.strokeStyle = "#7cbbac77";
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(x, y, (Math.abs(k) * r) / 4, r, 0, 0, Math.PI * 2);
      c.stroke();
      line(x - r, y + (k * r) / 5, x + r, y + (k * r) / 5, "#7cbbac77");
    }
    for (let j = 0; j < 9; j++) {
      const a = j * 5.2 + index,
        xx =
          x + (0.32 + 0.43 * Math.sin(j * 31 + index * 19)) * r * Math.cos(a),
        yy = y + (0.41 + 0.33 * Math.cos(j * 37 + index)) * r * Math.sin(a);
      c.beginPath();
      for (let k = 0; k < 72; k++) {
        const u = (k * Math.PI) / 36,
          s =
            r *
            (0.212 +
              0.028 * Math.cos(u * 8 + a) +
              0.022 * Math.sin(k * 19 + a) +
              0.085 * Math.sin(u * 3 + j + index));
        c.lineTo(xx + s * 1.4 * Math.cos(u), yy + s * Math.sin(u));
      }
      c.closePath();
      c.fillStyle = "#81a889b3";
      c.fill();
    }
    c.restore();
    c.strokeStyle = pale;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
    line(x + r, y, 1090, y, ink, 2);
    disc(1090, y, 5, pale);
    label(["EARTH", "ATLAS", "AKUPARA"][index], 1120, y + 8, 38, pale);
    label(
      [
        "1 SUN    /    ONLY MOON",
        "2× EARTH    /    1 SUN",
        "6–7× EARTH   /   2 SUNS",
      ][index],
      1120,
      y + 49,
      23,
    );
    sun(x - r - 81, y - 14);
    if (!index) {
      disc(878, 103, 13, pale);
      disc(883, 99, 11, "#081f25");
    }
    if (index === 2) sun(974, 623);
  }
  for (const [y, s] of [
    [208, "ICE WALL   /   FOUR GATES"],
    [492, "MONTANE RING"],
  ] as const) {
    line(110, y, 783, y, gold, 3);
    label(s, 112, y - 17, 25, gold);
    for (let j = 0; j < 26; j++) {
      const x = 597 + j * 9;
      line(x, y, x + 4, y - 8 - (j % 5) * 3, gold, 3);
    }
  }
  label("AETHER", 104, 315, 28, pale);
  label("OUTFLOW", 104, 350, 28, pale);
  line(254, 241, 254, 381, gold, 3);
  line(254, 381, 241, 359, gold, 3);
  line(254, 381, 267, 359, gold, 3);
  label("←   OUTER WASTES      /      UNBOUNDED SHELL   →", 301, 922, 28, pale);
  label("OBS.   04", 1374, 942, 23, gold);
  return canvas;
}
