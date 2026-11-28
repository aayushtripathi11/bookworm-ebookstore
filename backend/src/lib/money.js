/** Money is handled in integer paise internally to avoid floating point drift. */
export const toPaise = (value) => Math.round(Number(value) * 100);
export const fromPaise = (paise) => paise / 100;
