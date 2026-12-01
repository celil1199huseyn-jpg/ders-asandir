from manim import *
import os
config.background_color='#07111c'
class FinanceCurve(Scene):
    def construct(self):
        # Deliberately unlabelled and explicitly illustrative in metadata.
        axes=Axes(x_range=[0,3,1],y_range=[0,5,1],x_length=6,y_length=3,axis_config={'include_ticks':False,'include_numbers':False,'color':'#375866'})
        values=[4,4,0.2,0.2] if os.environ.get('FINANCE_CONCEPT')=='debt' else [2,2,4,4]
        curve=VMobject(color='#ffc861',stroke_width=8).set_points_as_corners([axes.c2p(i,y) for i,y in enumerate(values)])
        def price_icon(pos, count):
            bag=RoundedRectangle(width=.55,height=.6,corner_radius=.06,color='#dfbd86',fill_color='#af895c',fill_opacity=1).move_to(pos)
            handle=Arc(radius=.15,start_angle=0,angle=PI,color='#dfbd86').move_to(pos+UP*.4)
            coins=VGroup(*[Circle(radius=.09,color='#ffc861',fill_opacity=1,fill_color='#ffc861') for _ in range(count)])
            if count:coins.arrange_in_grid(cols=2,buff=.06).next_to(bag,UP,buff=.3)
            return VGroup(bag,handle,coins)
        before=price_icon(axes.c2p(.2,values[0])+LEFT*.4,2)
        after=price_icon(axes.c2p(2.7,values[-1])+RIGHT*.5,4)
        self.play(Create(axes),FadeIn(before),run_time=.5)
        self.play(Create(curve),run_time=1.8,rate_func=smooth)
        if os.environ.get('FINANCE_CONCEPT')!='debt':self.play(FadeIn(after),run_time=.5)
        else:self.wait(.5)
        self.wait(13.2)
