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
    private model;
    private raycaster;
    private mouse;
    private hoveredObject;
    private tooltip;
    private modelUrl;
    constructor(options: VisualConstructorOptions);
    private initThree;
    private fitCameraToObject;
    private loadModel;
    private initTooltip;
    private addMouseEvents;
    private handleClick;
    private handleHover;
    private resetHover;
    private animate;
    update(options: VisualUpdateOptions): void;
}
