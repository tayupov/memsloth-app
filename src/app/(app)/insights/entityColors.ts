export const TYPE_COLORS = {
  PERSON:     { fill: "#7F77DD", light: "#EEEDFE", dark: "#3C3489" },
  PROJECT:    { fill: "#1D9E75", light: "#E1F5EE", dark: "#085041" },
  COMPANY:    { fill: "#EF9F27", light: "#FAEEDA", dark: "#633806" },
  TECHNOLOGY: { fill: "#378ADD", light: "#E6F1FB", dark: "#0C447C" },
  LOCATION:   { fill: "#D85A30", light: "#FAECE7", dark: "#712B13" },
} as const;

export const TYPE_LABELS: Record<string, string> = {
  PERSON:     "People",
  PROJECT:    "Projects",
  COMPANY:    "Companies",
  TECHNOLOGY: "Technologies",
  LOCATION:   "Locations",
};

export const TYPE_ORDER = ["PERSON", "PROJECT", "COMPANY", "TECHNOLOGY", "LOCATION"] as const;
