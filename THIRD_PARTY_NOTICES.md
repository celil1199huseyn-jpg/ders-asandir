# Third-party research

`youtube-agent-skill` by Jake Schincariol is MIT-licensed: https://github.com/Jakeschincariol/youtube-agent-skill/blob/main/LICENSE

The read-only analysis patterns (channel-median outlier normalization, hook/package linting, and explicit separation of observed retention evidence from unavailable competitor retention) informed `pipeline/lib/youtube-agent-insights.js`. No upstream source code or videos were copied. The local implementation is dependency-free and consumes only evidence already supplied to the pipeline; it does not publish or scrape.
