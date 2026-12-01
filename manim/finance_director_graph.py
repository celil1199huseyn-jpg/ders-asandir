import json
import os
from manim import *

config.background_color = '#07111c'
GRAPH = json.loads(os.environ.get('FINANCE_GRAPH_JSON', '{"kind":"none","points":[]}'))
GRAPH_DURATION = max(3.0, float(os.environ.get('FINANCE_GRAPH_DURATION', '10')))
GOLD = '#ffc861'
CYAN = '#70e8ff'

class FinanceDirectorGraph(Scene):
    def construct(self):
        points = GRAPH.get('points', [])
        if GRAPH.get('kind') == 'none' or len(points) < 2:
            self.wait(0.2)
            return
        values = [float(p['value']) for p in points]
        low, high = min(values), max(values)
        span = max(high-low, abs(high)*0.15, 1.0)
        y0 = min(0, low-span*0.16) if GRAPH.get('kind') == 'bar' else low-span*0.16
        y1 = high+span*0.22
        axes = Axes(x_range=[0,len(points)-1,1], y_range=[y0,y1,(y1-y0)/4], x_length=5.2, y_length=2.7,
                    axis_config={'color':'#9eb5bb','stroke_width':3,'include_ticks':False,'include_numbers':False},
                    tips=False)
        caption = Text('ILLUSTRATIVE', font='DejaVu Sans', font_size=16, color='#a9c1c6').to_edge(UP,buff=.08)
        labels = VGroup(*[Text(str(p['label'])[:14], font='DejaVu Sans', font_size=15, color='#e6f1e9').move_to(axes.c2p(i,y0)-DOWN*.23) for i,p in enumerate(points)])
        dot_group = VGroup(*[Dot(axes.c2p(i,v),radius=.075,color=GOLD) for i,v in enumerate(values)])
        line = VMobject(color=GOLD,stroke_width=7).set_points_as_corners([axes.c2p(i,v) for i,v in enumerate(values)])
        value_labels=VGroup(*[Text(f"${v:,.2f}" if abs(v)<1000 else f"${v:,.0f}",font='DejaVu Sans',font_size=16,color=CYAN).next_to(dot_group[i],UP,buff=.1) for i,v in enumerate(values)])
        bars=[]
        if GRAPH.get('kind') == 'bar':
            for i,v in enumerate(values):
                base=axes.c2p(i,0);top=axes.c2p(i,v);height=max(.04,top[1]-base[1])
                bar=Rectangle(width=.64,height=height,stroke_color=CYAN,stroke_width=2,fill_color=GOLD if i%2==0 else CYAN,fill_opacity=.48).move_to((base+top)/2)
                bars.append(bar)
            value_labels=VGroup(*[Text(f"${v:,.2f}" if abs(v)<1000 else f"${v:,.0f}",font='DejaVu Sans',font_size=15,color=CYAN).next_to(bars[i],UP,buff=.08) for i,v in enumerate(values)])
        grid=VGroup(*[Line(axes.c2p(0,y),axes.c2p(len(points)-1,y),color='#35515e',stroke_width=1).set_opacity(.8) for y in [y0+(y1-y0)*i/4 for i in range(1,4)]])
        self.play(FadeIn(caption),Create(axes),Create(grid),FadeIn(labels),run_time=.7)
        if bars:
            self.play(LaggedStart(*[GrowFromEdge(b,DOWN) for b in bars],lag_ratio=.16),FadeIn(value_labels),run_time=1.5,rate_func=smooth)
        else:
            self.play(Create(line),LaggedStart(*[GrowFromCenter(d) for d in dot_group],lag_ratio=.1),FadeIn(value_labels),run_time=1.5,rate_func=smooth)
        self.wait(max(0.1, GRAPH_DURATION - 2.2))
