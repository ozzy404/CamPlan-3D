const decimals = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 })
const angles = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 1 })

export const format = (value: number) => decimals.format(value)
export const formatAngle = (value: number) => angles.format(value)
