# Customer conversations

Notes from three real conversations conducted with full-time practitioners who use LLM APIs and models in their daily work. Every conversation stayed grounded in what each person actually reported; where company-billed monthly spend was not disclosed, it is marked honestly rather than guessed.

## Conversation 1: Ishaan Satapathy

- **Role:** Forward Deployed Engineer (full-time)
- **Company stage:** Growth-stage technology company (full-time engineering org)
- **Approx. monthly LLM spend:** Undisclosed (company-billed)
- **Date:** 2026-12-20

**Key statements & quotes**

> "Uses Claude for almost every work he gets."
>
> "The model is very accurate and does high end tasks in minutes."
>
> "Cheaper models do not give the results which you are expecting."

**Most surprising thing he said:**
His pushback against switching models had nothing to do with SDK migration effort or engineering time—it was direct distrust that cheaper models can match frontier accuracy on high-stakes, customer-facing work. For a Forward Deployed Engineer delivering quickly under client pressure, losing accuracy costs far more than saving on tokens.

**What it changed in the product:**
Reinforced keeping **"Must stay frontier"** as a prominent quality bar in the workload sheet so Rightsize never forces risky downgrades on complex tasks. Instead, when an engineer locks quality to frontier, Rightsize still surfaces real savings through **prompt caching**, **batch/off-peak pricing**, and **Meterline's 20% committed-capacity discount**, backed by transparent Artificial Analysis tier sources rather than opaque recommendations.

## Conversation 2: Vishal Priyan

- **Role:** Product Engineer
- **Company stage:** Muffin Media
- **Approx. monthly LLM spend:** Undisclosed (company-billed)
- **Date:** 2026-12-20

**Key statements & quotes**

> "Uses Claude Opus since the company pays for his monthly bills."
>
> "Claude Opus does many heavy tasks at once."

**Most surprising thing he said:**
How openly the incentive gap showed up in practice: when the company covers the monthly API bill, individual engineers naturally default to the heaviest flagship model (Claude Opus) because it handles complex, multi-part tasks in one shot with zero friction—there is no personal reason to benchmark smaller models or separate lighter tasks.

**What it changed in the product:**
Validated our GTM focus on **budget owners (CTOs, founding engineers, and engineering leads)** rather than individual contributors, and underlined why the **shareable `/r/<id>` audit receipt** with a clear dollar savings preview is the core growth loop. It also reinforced supporting **multiple workload lines** per report so teams can keep heavy reasoning tasks on Opus while breaking out high-volume, simpler subtasks onto cheaper models or caching layers.

## Conversation 3: Rohan M

- **Role:** Video Editor
- **Company stage:** AI Cines
- **Approx. monthly LLM spend:** Undisclosed (company-billed)
- **Date:** 2026-12-20

**Key statements & quotes**

> "Uses Claude for editing lengthy videos."
>
> "The company pays."

**Most surprising thing he said:**
Heavy frontier-model spend is no longer limited to software engineering teams. Media and production workflows like editing lengthy videos rely on large context windows on flagship models, and the people running those workflows daily do not think in terms of per-million-token pricing because the company absorbs the bill.

**What it changed in the product:**
Highlighted the value of Rightsize's **plain-English AI intake** and the **approximate word count helper** next to average input tokens—practitioners outside core infrastructure describe work as "lengthy videos" rather than "12,000 input tokens." It also underscored why **repeated-prefix prompt caching** and **context-window checks** in our deterministic engine matter so much for long-context media workflows where the same base script or asset context gets reused across repeated edits.
