/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#7F77DD",
        health: "#E85D75",
        skills: "#7F77DD",
        habits: "#1D9E75",
        todos: "#378ADD",
        ideas: "#EF9F27",
      }
    }
  }
}

