from manim import *

config.pixel_width = 1920
config.pixel_height = 1080
config.frame_rate = 60
config.background_color = "#07111c"

class ActionReaction(Scene):
    """A compact Manim insert for the matching character push/recoil scene."""
    def construct(self):
        formula = Text("F₁ = −F₂", font="DejaVu Sans", font_size=46, color=WHITE)
        formula.to_edge(UP, buff=0.55)
        self.play(FadeIn(formula, shift=0.15 * DOWN), run_time=0.38, rate_func=smooth)

        contact = Circle(radius=0.16, color="#ffc861", stroke_width=7,
                         fill_color="#ffc861", fill_opacity=0.55).move_to(ORIGIN)
        left = Arrow(LEFT * 0.25, LEFT * 2.15, buff=0, color="#ffc861",
                     stroke_width=9, max_tip_length_to_length_ratio=0.14)
        right = Arrow(RIGHT * 0.25, RIGHT * 2.15, buff=0, color="#70e8ff",
                      stroke_width=9, max_tip_length_to_length_ratio=0.14)
        halo = Circle(radius=2.3, color="#70e8ff", stroke_width=4).move_to(ORIGIN).set_opacity(0)
        self.play(GrowFromCenter(contact), Create(left), Create(right), run_time=0.62, rate_func=smooth)
        self.play(halo.animate.scale(1.12).set_opacity(0.35), run_time=0.32, rate_func=smooth)
        self.play(halo.animate.scale(1.22).set_opacity(0), run_time=0.55, rate_func=smooth)
        self.wait(2.15)
        self.play(FadeOut(VGroup(formula, contact, left, right, halo)), run_time=0.42, rate_func=smooth)
        self.wait(0.4)
