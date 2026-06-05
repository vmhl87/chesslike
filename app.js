function query(succ, err, type, game, id, state, nid){
	fetch(`https://script.google.com/macros/s/AKfycbzZDb58mNiONNH2s5eIvd_H_osaYbNPHIiItSGkgoKx0nJm4Ozje-gMvYSu6_LdnXr4AQ/exec?type=${type}&game=${game}&id=${id}&state=${state}&nid=${nid}`)
		.then(res => res.text())
		.then(text => {
			const data = JSON.parse(text);
			if(data.success) succ(data.message);
			else err(data.message);
		});
}

let board, next_turn = "", players = [], game_state = false, last_state = "", ID, pending_update = false;

function setup(){
	createCanvas(windowWidth, windowHeight);

	board = new Array(8);

	for(let i=0; i<8; ++i){
		board[i] = new Array(8);
		for(let j=0; j<8; ++j) board[i][j] = [-1, -1, 0];
	}

	if(localStorage.getItem("ID") == null) localStorage.setItem("ID", Math.random().toString(16).substring(2, 10));
	ID = localStorage.getItem("ID");

	connect_loop();
}

function join_game(){
	query(
		e => { console.log("successfully joined game"); },
		e => { console.error("failed to join game:", e); },
		"add_player", "chesslike", ID, null, null
	);
}

function leave_game(){
	query(
		e => { console.log("successfully left game"); },
		e => { console.error("failed to leave game:", e); },
		"remove_player", "chesslike", ID, null, null
	);
}

function start_game(){
	let tiles = new Array(6*12);
	for(let i=0; i<6; ++i) for(let j=0; j<12; ++j) tiles[i*12+j] = i;

	for(let i=tiles.length-1; i>0; --i) {
		const j = Math.floor(Math.random() * (i+1));
		[tiles[i], tiles[j]] = [tiles[j], tiles[i]];
	}

	for(let i=0; i<8; ++i)
		for(let j=0; j<8; ++j)
			board[i][j][0] = tiles[i*8+j];

	board[7][1][1] = 0;
	board[7][1][2] = 2;
	board[7][2][1] = 0;
	board[7][2][2] = 2;
	board[7][5][1] = 0;
	board[7][5][2] = 2;
	board[7][6][1] = 0;
	board[7][6][2] = 2;

	board[0][1][1] = 1;
	board[0][1][2] = 2;
	board[0][2][1] = 1;
	board[0][2][2] = 2;
	board[0][5][1] = 1;
	board[0][5][2] = 2;
	board[0][6][1] = 1;
	board[0][6][2] = 2;

	query(
		e => { console.log("successfully started game"); },
		e => { console.error("failed to start game:", e); },
		"start_game", "chesslike", ID, JSON.stringify(board), ID
	);
}

function end_game(){
	query(
		e => { console.log("successfully ended game"); },
		e => { console.error("failed to end game:", e); },
		"end_game", "chesslike", null, null, null
	);
}

function update_game(){
	let next_player = null;

	{
		const F = players.filter(x => x != ID);
		if(F.length == 1) next_player = F[0];
	};

	if(next_player == null){
		console.error("could not determine next player");
		return;
	}

	pending_update = true;

	query(
		e => { console.log("successfully updated state"); },
		e => { console.error("failed to update state:", e); },
		"update_state", "chesslike", ID, JSON.stringify(board), next_player
	);
}

function connect_loop(){
	query(
		e => {
			if(last_state != e[0] || next_turn != e[1]){
				console.log("state updated:", e);
				last_state = e[0];
				next_turn = e[1];

				game_state = true;
				board = JSON.parse(e[0]);

				pending_update = false;
			}

			get_players();
		},
		e => {
			if(e != "game not in progress")
				console.error("state did not update:", e);

			if(game_state){
				for(let i=0; i<8; ++i)
					for(let j=0; j<8; ++j)
						board[i][j] = [-1, -1, 0];
			}

			game_state = false;
			get_players();
		},
		"request_state", "chesslike", null, null, null
	);

	function get_players(){
		query(
			e => {
				if(players.toString() != e.toString()){
					console.log("players updated:", e);
					players = e;
				}

				setTimeout(connect_loop, 100);
			},
			e => {
				console.error("players did not update:", e);
				setTimeout(connect_loop, 100);
			},
			"request_players", "chesslike", null, null, null
		);
	}
}

function windowResized(){
	resizeCanvas(windowWidth, windowHeight);
}

let is_mobile = false, select = null;

function mousePressed(){
	const board_size = Math.min(height, width-sidebar_size);
	const cell_size = ((board_size-margin*2) - spacing*7)/8;

	if(game_state){
		if(select != null && next_turn == ID && !pending_update){
			if(mouseX > margin && mouseX < board_size-margin && mouseY > margin && mouseY < board_size-margin){
				const x = Math.floor((mouseX-margin)/board_size * 8);
				const ry = Math.floor((mouseY-margin)/board_size * 8);
				const X = select[0];
				const rY = select[1];

				if(x == X && ry == rY){
					select = null;
					return;
				}
			}
		}

		if(select == null && next_turn == ID && !pending_update){
			if(mouseX > margin && mouseX < board_size-margin && mouseY > margin && mouseY < board_size-margin){
				const x = Math.floor((mouseX-margin)/board_size * 8);
				const y = Math.floor((mouseY-margin)/board_size * 8);

				let ry = y;
				if(players.length == 2 && players[1] == ID) ry = 7-y;

				if(board[ry][x][1] != -1 && players[board[ry][x][1]] == ID) select = [x, y];
			}
		}
	}
}

function mouseReleased(){
	const board_size = Math.min(height, width-sidebar_size);
	const cell_size = ((board_size-margin*2) - spacing*7)/8;

	if(game_state){
		if(select != null && next_turn == ID && !pending_update){
			if(mouseX > margin && mouseX < board_size-margin && mouseY > margin && mouseY < board_size-margin){
				const x = Math.floor((mouseX-margin)/board_size * 8);
				const ry = Math.floor((mouseY-margin)/board_size * 8);
				const X = select[0];
				const rY = select[1];

				if(x == X && ry == rY) return;

				let y = ry;
				let Y = rY;
				if(players.length == 2 && players[1] == ID) y = 7-ry, Y = 7-rY;

				for(let d of neigh(board[Y][X][0])){
					if(x == X+d[0] && y == Y+d[1]){
						if(board[y][x][1] == -1){ // move
							board[y][x][1] = board[Y][X][1];
							board[y][x][2] = board[Y][X][2];
							board[Y][X][1] = -1;
							board[Y][X][2] = 0;
							update_game();
							break;

						}else if(board[y][x][1] == 1-board[Y][X][1]){ // attack
							if(--board[y][x][2] == 0) board[y][x][1] = -1;

							let count = 0;
							for(let i=0; i<8; ++i) for(let j=0; j<8; ++j) if(board[i][j][1] == 1-board[Y][X][1]) ++count;
							if(count == 0) setTimeout(end_game, 10000);

							update_game();
							break;
						}
					}
				}
			}

			select = null;
		}

		if(mouseY > margin + 30 && mouseY < margin + 70 && mouseX > width-100 && players.includes(ID)){
			confirm_end_game = true;
			return;
		}

		if(confirm_end_game && mouseY > margin + 70 && mouseY < margin + 110 && mouseX > width-100 && players.includes(ID)){
			players = [];
			for(let i=0; i<8; ++i) for(let j=0; j<8; ++j) board[i][j] = [-1, -1, 0];
			end_game();
			game_state = false;
		}

	}else{
		if(players.length < 2){
			if(mouseY > margin + 30 && mouseY < margin + 70 && mouseX > width-100 && !players.includes(ID)){
				players.push(ID);
				join_game();
			}

			if(mouseY > margin + 70 && mouseY < margin + 110 && mouseX > width-100 && players.includes(ID)){
				players = players.filter(x => x != ID);
				leave_game();
			}

		}else if(players.includes(ID)){
			if(mouseY > margin + 30 && mouseY < margin + 70 && mouseX > width-100){
				start_game();
			}
		}
	}

	confirm_end_game = false;
}

function draw(){
	if(touches.length != 0) is_mobile = true;

	desktop_ui();
	//if(width > height) desktop_ui();
	//else mobile_ui();
}

const margin = 20;
const spacing = 10;
const sidebar_size = 400;

function desktop_ui(){
	background(200);

	fill(255); noStroke();

	const board_size = Math.min(height, width-sidebar_size);
	const cell_size = ((board_size-margin*2) - spacing*7)/8;
	
	for(let ry=0; ry<8; ++ry){
		for(let x=0; x<8; ++x){
			let y = ry;
			if(players.length == 2 && players[1] == ID) y = 7-ry;

			push();
			translate(margin + cell_size*x + spacing*x, margin + cell_size*ry + spacing*ry);
			scale(cell_size, cell_size);
			rect(0, 0, 1, 1);
			draw_cell_symbol(board[y][x][0]);

			if(board[y][x][1] != -1){
				if(!board[y][x][2]) continue;

				fill(255, 100, 100);
				if(board[y][x][1]) fill(100, 100, 255);
				circle(0.5, 0.5, 0.3);

				if(board[y][x][2] == 2){
					fill(200, 50, 50);
					if(board[y][x][1]) fill(50, 50, 200);
					circle(0.5, 0.5, 0.15);
				}
			}

			pop();
		}
	}

	if(select != null){
		const x = select[0];
		const y = select[1];

		let ry = y;
		if(players.length == 2 && players[1] == ID) ry = 7-y;

		fill(255, 0, 0, 50);
		if(players.length == 2 && players[1] == ID) fill(0, 0, 255, 50);

		for(let d of neigh(board[ry][x][0])){
			const X = x+d[0];
			const Y = y+d[1];
			if(X < 0 || Y < 0 || X > 7 || Y > 7) continue;
			rect(margin + cell_size*X + spacing*X + spacing/2, margin + cell_size*Y + spacing*Y + spacing/2, cell_size - spacing, cell_size - spacing);
		}
	}

	if(select == null && !is_mobile && mouseIsPressed){
		if(mouseX > margin && mouseX < board_size-margin && mouseY > margin && mouseY < board_size-margin){
			const x = Math.floor((mouseX-margin)/board_size * 8);
			const y = Math.floor((mouseY-margin)/board_size * 8);

			let ry = y;
			if(players.length == 2 && players[1] == ID) ry = 7-y;

			fill(0, 50);
			for(let d of neigh(board[ry][x][0])){
				const X = x+d[0];
				const Y = y+d[1];
				if(X < 0 || Y < 0 || X > 7 || Y > 7) continue;
				rect(margin + cell_size*X + spacing*X + spacing/2, margin + cell_size*Y + spacing*Y + spacing/2, cell_size - spacing, cell_size - spacing);
			}
		}
	}

	if(game_state){
		textSize(30); textAlign(RIGHT, TOP); noStroke();

		if(players.includes(ID)){ // active player
			if(next_turn == ID){
				fill(100);
				text("Your Turn", width-margin, margin);

			}else{
				fill(100);
				text("Opponent Turn", width-margin, margin);
			}

			textSize(20);

			fill(120);
			text("End Game", width-margin, margin + 30 + margin);

			if(confirm_end_game) text("Confirm End Game", width-margin, margin + 70 + margin);

		}else{ // spectator
			if(next_turn == players[0]){
				fill(100);
				text("Red Turn", width-margin, margin);

			}else{
				fill(100);
				text("Blue Turn", width-margin, margin);
			}
		}

	}else{
		textSize(30); textAlign(RIGHT, TOP); noStroke();

		if(players.length < 2){
			fill(100);
			text(`Waiting For Players (${players.length}/2)`, width-margin, margin);

			textSize(20);
			fill(120);

			text("Join Lobby", width-margin, margin + 30 + margin);

			if(players.includes(ID)) text("Leave Lobby", width-margin, margin + 70 + margin);

		}else{
			fill(100);
			text(`Waiting For Game Start`, width-margin, margin);

			textSize(20);
			fill(120);

			if(players.includes(ID)) text("Start Game", width-margin, margin + 30 + margin);
		}
	}
}

function mobile_ui(){
	background(200);
	fill(0); noStroke(); textAlign(CENTER, CENTER);
	text("Mobile UI Under Construction", width/2, height/2);
}

function neigh(t){
	if(t == 0) return [[-1, -1], [-1, 1], [1, -1], [1, 1]];

	if(t == 1) return [[-1, 0], [1, 0], [0, -1], [0, 1]];

	if(t == 2) return [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

	if(t == 3) return [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [-1, 1], [1, -1], [1, 1]];

	if(t == 4) return [[-2, -2], [-2, 2], [2, -2], [2, 2]];

	if(t == 5) return [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [1, -2], [-1, 2], [1, 2]];

	return [];
}

function draw_cell_symbol(t){
	push();
	stroke(150); strokeWeight(0.025);

	if(t == 0){ // x
		const M = 0.2;
		line(0.5-M, 0.5-M, 0.5+M, 0.5+M);
		line(0.5-M, 0.5+M, 0.5+M, 0.5-M);
	}

	if(t == 1){ // +
		const M = 0.2 * Math.sqrt(2);
		line(0.5, 0.5-M, 0.5, 0.5+M);
		line(0.5-M, 0.5, 0.5+M, 0.5);
	}

	if(t == 2){ // *
		const M = 0.2;
		line(0.5-M, 0.5-M, 0.5+M, 0.5+M);
		line(0.5-M, 0.5+M, 0.5+M, 0.5-M);
		const N = 0.2 * Math.sqrt(2);
		line(0.5, 0.5-N, 0.5, 0.5+N);
		line(0.5-N, 0.5, 0.5+N, 0.5);
	}

	if(t == 3){ // diamond
		const M = 0.3;
		const N = 0.02;
		line(0.5-M-N, 0.5, 0.5-M+N, 0.5);
		line(0.5-M, 0.5-N, 0.5-M, 0.5+N);
		line(0.5+M-N, 0.5, 0.5+M+N, 0.5);
		line(0.5+M, 0.5-N, 0.5+M, 0.5+N);
		line(0.5-N, 0.5-M, 0.5+N, 0.5-M);
		line(0.5, 0.5-M-N, 0.5, 0.5-M+N);
		line(0.5-N, 0.5+M, 0.5+N, 0.5+M);
		line(0.5, 0.5+M-N, 0.5, 0.5+M+N);
		const O = 0.6;
		line(0.5-M*O-N, 0.5-M*O, 0.5-M*O+N, 0.5-M*O);
		line(0.5-M*O, 0.5-M*O-N, 0.5-M*O, 0.5-M*O+N);
		line(0.5+M*O-N, 0.5-M*O, 0.5+M*O+N, 0.5-M*O);
		line(0.5+M*O, 0.5-M*O-N, 0.5+M*O, 0.5-M*O+N);
		line(0.5-M*O-N, 0.5+M*O, 0.5-M*O+N, 0.5+M*O);
		line(0.5-M*O, 0.5+M*O-N, 0.5-M*O, 0.5+M*O+N);
		line(0.5+M*O-N, 0.5+M*O, 0.5+M*O+N, 0.5+M*O);
		line(0.5+M*O, 0.5+M*O-N, 0.5+M*O, 0.5+M*O+N);
	}

	if(t == 4){ // square
		const M = 0.2;
		const N = 0.02;
		line(0.5-M-N, 0.5-M-N, 0.5-M+N, 0.5-M+N);
		line(0.5-M+N, 0.5-M-N, 0.5-M-N, 0.5-M+N);
		line(0.5+M-N, 0.5-M-N, 0.5+M+N, 0.5-M+N);
		line(0.5+M+N, 0.5-M-N, 0.5+M-N, 0.5-M+N);
		line(0.5-M-N, 0.5+M-N, 0.5-M+N, 0.5+M+N);
		line(0.5-M+N, 0.5+M-N, 0.5-M-N, 0.5+M+N);
		line(0.5+M-N, 0.5+M-N, 0.5+M+N, 0.5+M+N);
		line(0.5+M+N, 0.5+M-N, 0.5+M-N, 0.5+M+N);
	}

	if(t == 5){ // circle
		const M = 0.25;
		const N = 0.65;
		line(0.5-M, 0.5-M*N, 0.5-M*N, 0.5-M);
		line(0.5+M, 0.5-M*N, 0.5+M*N, 0.5-M);
		line(0.5-M, 0.5+M*N, 0.5-M*N, 0.5+M);
		line(0.5+M, 0.5+M*N, 0.5+M*N, 0.5+M);
	}

	fill(255); noStroke();
	circle(0.5, 0.5, 0.35);

	pop();
}
