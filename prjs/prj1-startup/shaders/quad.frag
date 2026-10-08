#version 300 es


precision highp float;

out vec4 color;
in vec2 v_position;


void main() {
    float a = sqrt((abs(v_position.x + 1.0) * abs(v_position.x + 1.0)) + (abs(v_position.y + .0) + abs(v_position.y+ .0)));
    float b = sqrt((abs(v_position.x - 1.0) * abs(v_position.x - 1.0)) + (abs(v_position.y + .0) + abs(v_position.y+ .0)));
    if (a > b){
        color = vec4(0.2f, 0.4f, 0.6f, 1.0f);
    }else{
        color = vec4(0.6f, 0.36f, 0.2f, 1.0f);
    }
    

}
