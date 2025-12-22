import powerbi from "powerbi-visuals-api";
import "./../style/visual.less";
import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
export declare class Visual implements IVisual {
    private target;
    private scene;
    private camera;
    private renderer;
    private controls;
    private bars;
    private axesGroup;
    private labelSprites;
    private raycaster;
    private mouse;
    private hoveredBar;
    private tooltip;
    constructor(options: VisualConstructorOptions);
    private initThree;
    private initTooltip;
    private addMouseEvents;
    private checkHover;
    private createBars;
    private makeTextSprite;
    private createAxes;
    private animate;
    update(options: VisualUpdateOptions): void;
}
