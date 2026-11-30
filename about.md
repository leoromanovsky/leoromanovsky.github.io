---
layout: page
title: About
kicker: Hello
permalink: /about/
---

I'm Leo, a software engineer who likes building the systems underneath products: data platforms, infrastructure, and the tools that help teams make better decisions.

I'm a founding engineer at [Eppo](https://www.geteppo.com), the experimentation and feature-flagging platform acquired by [Datadog](https://www.datadoghq.com) in 2025. Before that I worked on [Uber's self-driving car program](https://www.uber.com/blog/machine-learning-model-life-cycle-version-control/), and before that I was an early engineer on [Strava](https://www.strava.com)'s infrastructure team.

## Talks

{% for t in site.data.talks -%}
- [{{ t.title }}]({{ t.url }}), {{ t.event }}{% if t.slides %} ([slides]({{ t.slides }})){% endif %}
{% endfor %}
## Elsewhere

- [GitHub](https://github.com/leoromanovsky)
- [X / Twitter](https://x.com/leoromanovsky)
- [RSS feed](/feed.xml)
