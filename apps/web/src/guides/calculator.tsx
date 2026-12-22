'use client'
import { useState } from 'react'
import s from './guides.module.css'

const n = (v: number) => Math.round(v).toLocaleString('en-US')

/** Views a budget buys at a chosen price per 1,000. */
export function Calculator() {
  const [budget, setBudget] = useState(10000)
  const [price, setPrice] = useState(2)
  return (
    <section className={s.calc} aria-labelledby="calculator">
      <h2 id="calculator">Work out your own campaign</h2>
      <div className={s.calcRow}>
        <label htmlFor="calc-budget">
          Budget for the clips <output>${n(budget)}</output>
        </label>
        <input
          id="calc-budget"
          type="range"
          min={3000}
          max={100000}
          step={1000}
          value={budget}
          onChange={(e) => setBudget(Number(e.target.value))}
        />
      </div>
      <div className={s.calcRow}>
        <label htmlFor="calc-price">
          Price per 1,000 views <output>${price.toFixed(2)}</output>
        </label>
        <input
          id="calc-price"
          type="range"
          min={0.5}
          max={5}
          step={0.25}
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
        />
      </div>
      <div className={s.calcOut} aria-live="polite">
        <strong>{n((budget / price) * 1000)}</strong>
        views that were counted and checked
      </div>
      <p>
        This is the money that goes to clippers. Running the campaign is a fee on top. The real number of views depends
        on your content, your countries and your rules.
      </p>
    </section>
  )
}
