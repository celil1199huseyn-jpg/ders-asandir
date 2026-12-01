from manim import *
import os
config.background_color='#07111c'
class FinanceCurve(Scene):
    def construct(self):
        # Deliberately unlabelled and explicitly illustrative in metadata.
        axes=Axes(x_range=[0,3,1],y_range=[0,5,1],x_length=6,y_length=3,axis_config={'include_ticks':False,'include_numbers':False,'color':'#375866'})
        values=[4,4,0.2,0.2] if os.environ.get('FINANCE_CONCEPT')=='debt' else [2,2,4,4]
        curve=VMobject(color='#ffc861',stroke_width=8).set_points_as_corners([axes.c2p(i,y) for i,y in enumerate(values)])
        self.play(Create(axes),run_time=.5);self.play(Create(curve),run_time=1.8,rate_func=smooth);self.wait(13.7)
