#version 300 es


precision highp float;
const int MAX_SITES = 60; 
out vec4 color;
in vec2 v_position;

uniform vec2 u_positions[MAX_SITES];
uniform vec4 u_colors[MAX_SITES];
uniform int u_count;


void main() {
   int best = -1;
   float closest_distance = 600000.;
   for(int i = 0; i < u_count; i++){
    float dx = v_position.x - u_positions[i].x;
    float dy = v_position.y - u_positions[i].y;
    float current = sqrt(dx * dx + dy * dy);
    if ( current < closest_distance){
        closest_distance = current;
        best = i;
    }
    
   }
    if(best == -1){
        color = vec4(0.0f, 0.08f, 1.0f, 1.0f);
    }else{
        color = u_colors[best];
    }
    

}
