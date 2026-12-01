import json, os
from manim import *
config.background_color = '#07111c'
config.frame_width = 12
config.frame_height = 8
class OrderedLesson(Scene):
    def construct(self):
        with open(os.environ['STUDIO_PLAN_FILE'], encoding='utf-8') as handle:
            plan = json.load(handle)
        for step in plan['steps']:
            # Child animations register individual dots with Scene. Clear the
            # complete scientific layer, not just the parent VGroup reference.
            self.clear()
            n = step['n']
            if not isinstance(n, int) or n < 1 or n > 99:
                raise ValueError('Count must be a verified integer 1..99')
            tens, units = divmod(n, 10)
            dots = VGroup(*[Dot(radius=.13, color='#ffc861') for _ in range(n)])
            dots.arrange_in_grid(cols=10, buff=.27).move_to(UP*.4)
            number = Text(str(n), font='DejaVu Sans', font_size=60, color=WHITE).move_to(DOWN*2.8)
            self.play(LaggedStart(*[GrowFromCenter(x) for x in dots], lag_ratio=.025), FadeIn(number), run_time=1.5)
            rods = VGroup()
            for t in range(tens):
                frame = RoundedRectangle(width=.48,height=3.7,corner_radius=.1,color='#9ae4c9',fill_opacity=.12)
                frame.move_to(LEFT*2.7+RIGHT*t*.85+UP*.2)
                rods.add(frame)
            targets=[]
            for i in range(n):
                if i < tens*10:
                    target=LEFT*2.7+RIGHT*(i//10)*.85+UP*(1.77-(i%10)*.35)
                else:
                    k=i-tens*10;target=RIGHT*(.7+(k%5)*.55)+UP*(.8-(k//5)*.65)
                targets.append(dots[i].animate.move_to(target))
            self.play(*targets, run_time=1.25, rate_func=smooth)
            if tens:self.play(Create(rods),run_time=.5)
            else:self.wait(.5)
            self.wait(max(.1,step['duration']-3.25))
            self.clear()
