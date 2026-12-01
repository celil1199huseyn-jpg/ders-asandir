import React from "react";
import { Composition, registerRoot } from "remotion";
import { MinimumPaymentTrap, MINIMUM_PAYMENT_FRAMES } from "./minimum-payment";

const Root: React.FC = () => <Composition id="MinimumPaymentTrap" component={MinimumPaymentTrap} width={1080} height={1920} fps={60} durationInFrames={MINIMUM_PAYMENT_FRAMES} />;
registerRoot(Root);
