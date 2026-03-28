export class IndicatorService {
  getSeriesBySource(candles, source) {
    return candles.map((candle) => candle[source]);
  }

  calculateSma(values, length) {
    const result = Array(values.length).fill(null);
    let rollingSum = 0;

    for (let index = 0; index < values.length; index += 1) {
      rollingSum += values[index];
      if (index >= length) {
        rollingSum -= values[index - length];
      }
      if (index >= length - 1) {
        result[index] = rollingSum / length;
      }
    }

    return result;
  }

  calculateEma(values, length) {
    const result = Array(values.length).fill(null);
    const multiplier = 2 / (length + 1);
    let ema = null;

    for (let index = 0; index < values.length; index += 1) {
      const value = values[index];
      ema = ema === null ? value : ((value - ema) * multiplier) + ema;
      if (index >= length - 1) {
        result[index] = ema;
      }
    }

    return result;
  }

  parseColorToken(token) {
    const palette = {
      teal: "#0b7a75",
      amber: "#c46d2d",
      red: "#b42318",
      green: "#0f8a42",
      blue: "#225ea8",
      white: "#f9f6ef"
    };

    if (!token) {
      return "#225ea8";
    }

    const match = token.match(/color\.(\w+)/);
    return match && palette[match[1]] ? palette[match[1]] : "#225ea8";
  }

  detectUnsupportedFeatures(lines) {
    const checks = [
      { pattern: /\binput\.(int|bool|float|string)\s*\(/, label: "input.*" },
      { pattern: /\bta\.pivot(high|low)\s*\(/, label: "ta.pivothigh / ta.pivotlow" },
      { pattern: /\bplotshape\s*\(/, label: "plotshape(...)" },
      { pattern: /\bbgcolor\s*\(/, label: "bgcolor(...)" },
      { pattern: /\bline\.new\s*\(/, label: "line.new(...)" },
      { pattern: /\blabel\.new\s*\(/, label: "label.new(...)" },
      { pattern: /\bbox\.(new|set_)\s*\(/, label: "box.new / box.set_*" },
      { pattern: /\btable\.(new|cell)\s*\(/, label: "table.new / table.cell" },
      { pattern: /\bvar\s+(bool|float|int|string|box|table|label|line)\b/, label: "persistent var state" },
      { pattern: /\bif\b/, label: "bar-by-bar conditional state logic" }
    ];

    return checks
      .filter((check) => lines.some((line) => check.pattern.test(line)))
      .map((check) => check.label);
  }

  compile(script) {
    const lines = script
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("//"));

    if (!lines.length) {
      throw new Error("Indicator script is empty.");
    }

    const header = lines.find((line) => line.startsWith("indicator("));
    if (!header) {
      throw new Error("Missing indicator(...) declaration.");
    }

    const headerMatch = header.match(/indicator\(\s*"([^"]+)"/);
    const indicatorName = headerMatch ? headerMatch[1] : "Custom Indicator";
    const plotLines = lines.filter((line) => line.startsWith("plot("));

    if (!plotLines.length) {
      const unsupported = this.detectUnsupportedFeatures(lines);
      if (unsupported.length) {
        throw new Error(
          `This Pine script uses unsupported features: ${unsupported.slice(0, 5).join(", ")}. ` +
          "Currently supported: plot(ta.sma(...)) and plot(ta.ema(...))."
        );
      }
      throw new Error("Add at least one supported plot(...) line.");
    }

    const indicators = plotLines.map((line) => {
      const plotMatch = line.match(
        /^plot\(\s*ta\.(sma|ema)\((open|high|low|close)\s*,\s*(\d+)\)\s*(?:,\s*(.*))?\)$/
      );

      if (!plotMatch) {
        throw new Error(
          "Only plot(ta.sma(source, length), ...) and plot(ta.ema(source, length), ...) are supported."
        );
      }

      const optionsText = plotMatch[4] || "";
      const titleMatch = optionsText.match(/title\s*=\s*"([^"]+)"/);
      const length = Number(plotMatch[3]);

      if (!Number.isInteger(length) || length < 1 || length > 200) {
        throw new Error("Indicator length must be between 1 and 200.");
      }

      return {
        method: plotMatch[1],
        source: plotMatch[2],
        length,
        color: this.parseColorToken(optionsText),
        title: titleMatch ? titleMatch[1] : `${plotMatch[1].toUpperCase()} ${length}`,
        values: []
      };
    });

    return {
      name: indicatorName,
      indicators
    };
  }

  evaluateIndicator(spec, candles) {
    const sourceValues = this.getSeriesBySource(candles, spec.source);
    if (spec.method === "sma") {
      return this.calculateSma(sourceValues, spec.length);
    }
    if (spec.method === "ema") {
      return this.calculateEma(sourceValues, spec.length);
    }
    return Array(sourceValues.length).fill(null);
  }

  refresh(indicators, candles) {
    return indicators.map((indicator) => ({
      ...indicator,
      values: this.evaluateIndicator(indicator, candles)
    }));
  }
}
