//! `cram`: the CRAM study app server. Storage, HTTP API, SSE, omp agents, embedded UI.

use std::net::IpAddr;
use std::path::PathBuf;

use clap::{Parser, Subcommand};
use cram_server::{CancellationToken, Config, DEFAULT_PORT};

#[derive(Parser)]
#[command(name = "cram", version, about = "CRAM: study maps, spaced repetition and agent tutors")]
struct Cli {
    #[command(subcommand)]
    command: Option<Command>,
    /// Port to listen on.
    #[arg(long, global = true, default_value_t = DEFAULT_PORT)]
    port: u16,
    /// Address to bind.
    #[arg(long, global = true, default_value = "127.0.0.1")]
    listen: IpAddr,
    /// Data directory (default: $CRAM_DATA, else $XDG_DATA_HOME/cram, else ~/.local/share/cram).
    #[arg(long, global = true)]
    data: Option<PathBuf>,
    /// Open the app in the browser once it is listening.
    #[arg(long, global = true)]
    open: bool,
}

#[derive(Subcommand)]
enum Command {
    /// Run the server (the default).
    Serve,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "cram=info,cram_server=info,warn".into()),
        )
        .init();
    let cli = Cli::parse();
    // `serve` is the only command and the default.
    match cli.command {
        Some(Command::Serve) | None => {}
    }

    let shutdown = CancellationToken::new();
    let config = Config { port: cli.port, listen: cli.listen, data: cli.data, omp: None, open: cli.open };
    let server = cram_server::start(config, shutdown.clone()).await?;
    tokio::spawn(async move {
        let _ = tokio::signal::ctrl_c().await;
        tracing::info!("shutting down");
        shutdown.cancel();
    });
    server.finished().await
}
