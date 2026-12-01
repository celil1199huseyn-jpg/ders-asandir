import React from "react";
import { Composition, registerRoot } from "remotion";
import { FinanceInstallments } from "./film";

const Root: React.FC = () => <Composition id="FinanceInstallmentsEval" component={FinanceInstallments} width={1080} height={1920} fps={60} durationInFrames={900} />;
registerRoot(Root);
